import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Booking, Client, Counter, Expense, Item, Package, Payment, Photo, Setting, Staff, User } from '../models/index.js';
import { getBusiness, markBackup, saveBusiness } from '../services/settings.js';
import { smsConfigured } from '../services/notify.js';
import { allow, requireAuth, wrap } from '../middleware/auth.js';
import { HOLDING, freeQty } from '../lib/availability.js';
import { addDays, isDay, today } from '../lib/dates.js';
import { overlapping, summary } from '../services/bookings.js';

// ---------- auth ----------
export const auth = Router();
// Lock a phone (and the device's address) for 15 minutes after 5 wrong passwords in 15 minutes.
const fails = new Map();
const WINDOW = 15 * 60 * 1000;
function lockedFor(key) {
  const f = fails.get(key);
  if (!f) return 0;
  if (Date.now() - f.first > WINDOW) { fails.delete(key); return 0; }
  return f.count >= 5 ? Math.ceil((f.first + WINDOW - Date.now()) / 60000) : 0;
}
function fail(key) {
  const f = fails.get(key);
  if (!f || Date.now() - f.first > WINDOW) fails.set(key, { first: Date.now(), count: 1 });
  else f.count++;
  if (fails.size > 10000) fails.clear();
}
auth.post('/login', wrap(async (req, res) => {
  const phone = String(req.body.phone || '').trim();
  const keys = [`p:${phone}`, `ip:${req.ip}`];
  const wait = Math.max(...keys.map(lockedFor));
  if (wait) return res.status(429).json({ error: `Too many wrong tries. Try again in ${wait} minute${wait > 1 ? 's' : ''}, or ask the owner to reset your password.` });
  const u = await User.findOne({ phone, active: true });
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.passwordHash))) {
    keys.forEach(fail);
    return res.status(401).json({ error: 'Wrong phone or password.' });
  }
  keys.forEach((k) => fails.delete(k));
  const token = jwt.sign({ id: u._id, role: u.role, name: u.name }, process.env.JWT_SECRET, { expiresIn: '12h' });
  res.json({ token, user: { id: u._id, name: u.name, role: u.role } });
}));
// Anyone signed in can change their own password (needs the current one).
auth.post('/password', requireAuth, wrap(async (req, res) => {
  const { current, next } = req.body;
  if (!next || String(next).length < 8) return res.status(400).json({ error: 'New password needs 8 or more characters.' });
  const u = await User.findById(req.user.id);
  if (!u || !(await bcrypt.compare(String(current || ''), u.passwordHash))) return res.status(400).json({ error: 'Your current password is not right.' });
  u.passwordHash = await bcrypt.hash(String(next), 10);
  await u.save();
  res.json({ ok: true });
}));
auth.get('/me', requireAuth, (req, res) => res.json(req.user));

// ---------- users (owner only) ----------
export const users = Router();
users.get('/', allow(), wrap(async (_req, res) => res.json(await User.find().select('-passwordHash').lean())));
users.post('/', allow(), wrap(async (req, res) => {
  const { name, phone, role, password } = req.body;
  if (!password || password.length < 8) return res.status(400).json({ error: 'Password needs 8 or more characters.' });
  const u = await User.create({ name, phone, role, passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ id: u._id, name: u.name, role: u.role });
}));
// Change role, switch a login off or on, or reset a password. The owner cannot lock themselves out.
users.patch('/:id', allow(), wrap(async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) return res.status(404).json({ error: 'User not found.' });
  const self = String(u._id) === String(req.user.id);
  if (self && (req.body.active === false || (req.body.role && req.body.role !== 'owner')))
    return res.status(400).json({ error: 'You cannot remove your own owner access.' });
  if ('name' in req.body) u.name = req.body.name;
  if ('role' in req.body) u.role = req.body.role;
  if ('active' in req.body) u.active = Boolean(req.body.active);
  if (req.body.password) {
    if (req.body.password.length < 8) return res.status(400).json({ error: 'Password needs 8 or more characters.' });
    u.passwordHash = await bcrypt.hash(req.body.password, 10);
  }
  await u.save();
  res.json({ _id: u._id, name: u.name, phone: u.phone, role: u.role, active: u.active });
}));

// ---------- catalogue ----------
export const items = Router();
const ITEM_FIELDS = ['category', 'name', 'unit', 'price', 'perGuest', 'qtyOwned', 'replacementCost', 'minLevel', 'active', 'showOnline', 'description', 'photo'];
const pickItem = (b, keys) => Object.fromEntries(keys.filter((k) => k in b).map((k) => [k, b[k]]));
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

// ?all=1 includes hidden items (for the Prices & stock screen).
items.get('/', wrap(async (req, res) =>
  res.json(await Item.find(req.query.all ? {} : { active: true }).sort({ category: 1, price: 1 }).lean())));

items.post('/', allow(), wrap(async (req, res) => {
  const body = pickItem(req.body, ITEM_FIELDS);
  if (!body.name?.trim() || !body.category?.trim() || !body.unit?.trim()) return res.status(400).json({ error: 'Name, category and unit are required.' });
  if (!(body.price >= 0)) return res.status(400).json({ error: 'Enter a price.' });
  let code = slug(body.name) || 'item';
  for (let i = 2; await Item.exists({ code }); i++) code = `${slug(body.name)}-${i}`;
  res.status(201).json(await Item.create({ ...body, name: body.name.trim(), category: body.category.trim(), code }));
}));

items.patch('/:id', allow('store'), wrap(async (req, res) => {
  // Store keeper may change counts; only the owner changes prices, names and visibility.
  const keys = req.user.role === 'owner' ? ITEM_FIELDS : ['qtyOwned', 'minLevel'];
  const body = pickItem(req.body, keys);
  for (const k of ['price', 'qtyOwned', 'replacementCost', 'minLevel'])
    if (k in body && !(Number(body[k]) >= 0)) return res.status(400).json({ error: `${k} must be 0 or more.` });
  const it = await Item.findByIdAndUpdate(req.params.id, body, { new: true, runValidators: true });
  if (!it) return res.status(404).json({ error: 'Item not found.' });
  // Warn (not block) when the new count is below what is already booked on a future day.
  let warning = null;
  if ('qtyOwned' in body && !it.perGuest) {
    const upcoming = await overlapping(today(), addDays(today(), 365));
    let peak = 0;
    for (let d = today(); d <= addDays(today(), 365); d = addDays(d, 1)) {
      const used = it.qtyOwned - freeQty(it._id, it.qtyOwned, upcoming, d, d);
      if (used > peak) peak = used;
      if (d > addDays(today(), 120)) break; // next four months is enough for a warning
    }
    if (peak > it.qtyOwned) warning = `${peak} are already booked on a coming date, more than the ${it.qtyOwned} you now own.`;
  }
  res.json({ item: it, warning });
}));

export const packages = Router();
packages.get('/', wrap(async (req, res) => res.json(await Package.find(req.query.all ? {} : { active: true }).populate('items.item').lean())));
async function cleanPackageItems(list) {
  if (!Array.isArray(list)) throw Object.assign(new Error('Package items must be a list.'), { status: 400 });
  const rows = list.filter((x) => x && x.item).slice(0, 40).map((x) => ({ item: String(x.item?._id ?? x.item), qty: Math.round(Number(x.qty)), perGuest: Boolean(x.perGuest) }));
  if (rows.some((x) => !(x.qty > 0 && x.qty <= 5000))) throw Object.assign(new Error('Each quantity must be between 1 and 5000.'), { status: 400 });
  const ids = [...new Set(rows.map((x) => x.item))];
  if (ids.some((id) => !/^[a-f0-9]{24}$/.test(id)) || (await Item.countDocuments({ _id: { $in: ids } })) !== ids.length) throw Object.assign(new Error('Unknown item in package.'), { status: 400 });
  if (new Set(rows.map((x) => x.item)).size !== rows.length) throw Object.assign(new Error('An item is listed twice. Combine the quantities.'), { status: 400 });
  return rows;
}
packages.post('/', allow(), wrap(async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 80);
  if (!name) return res.status(400).json({ error: 'Give the package a name.' });
  if (await Package.exists({ name })) return res.status(409).json({ error: 'A package with that name already exists.' });
  const p = await Package.create({ name, description: String(req.body.description || '').slice(0, 400), items: await cleanPackageItems(req.body.items || []), showOnline: false });
  res.status(201).json(await p.populate('items.item'));
}));
packages.patch('/:id', allow(), wrap(async (req, res) => {
  const body = Object.fromEntries(['name', 'description', 'photo', 'showOnline', 'active', 'items'].filter((k) => k in req.body).map((k) => [k, req.body[k]]));
  if ('items' in body) body.items = await cleanPackageItems(body.items);
  if ('name' in body) { body.name = String(body.name).trim().slice(0, 80); if (!body.name) return res.status(400).json({ error: 'Give the package a name.' }); }
  const p = await Package.findByIdAndUpdate(req.params.id, body, { new: true, runValidators: true }).populate('items.item');
  if (!p) return res.status(404).json({ error: 'Package not found.' });
  res.json(p);
}));

// ---------- photos (owner) ----------
export const photos = Router();
const MAX_PHOTO = 900 * 1024;
photos.get('/', allow(), wrap(async (_req, res) => res.json(await Photo.find().select('-data').sort({ gallery: -1, order: 1, createdAt: -1 }).lean())));
photos.post('/', allow(), wrap(async (req, res) => {
  const m = /^data:(image\/(?:jpeg|webp|png));base64,([A-Za-z0-9+/=]+)$/.exec(req.body.dataUrl || '');
  if (!m) return res.status(400).json({ error: 'Send a JPEG, WebP or PNG image.' });
  const data = Buffer.from(m[2], 'base64');
  if (data.length > MAX_PHOTO) return res.status(413).json({ error: 'Photo is too large. Try a smaller one.' });
  const p = await Photo.create({ data, contentType: m[1], width: req.body.width, height: req.body.height, caption: req.body.caption, gallery: Boolean(req.body.gallery), credit: req.body.credit });
  res.status(201).json({ _id: p._id, caption: p.caption, gallery: p.gallery, width: p.width, height: p.height });
}));
photos.patch('/:id', allow(), wrap(async (req, res) => {
  const body = Object.fromEntries(['caption', 'gallery', 'order', 'credit'].filter((k) => k in req.body).map((k) => [k, req.body[k]]));
  const p = await Photo.findByIdAndUpdate(req.params.id, body, { new: true }).select('-data');
  if (!p) return res.status(404).json({ error: 'Photo not found.' });
  res.json(p);
}));
photos.delete('/:id', allow(), wrap(async (req, res) => {
  await Promise.all([Item.updateMany({ photo: req.params.id }, { $unset: { photo: 1 } }), Package.updateMany({ photo: req.params.id }, { $unset: { photo: 1 } })]);
  await Photo.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
}));

// ---------- clients ----------
export const clients = Router();
clients.get('/', wrap(async (req, res) => {
  const q = req.query.q ? { $or: [{ name: new RegExp(escapeRe(req.query.q), 'i') }, { phone: new RegExp(escapeRe(req.query.q)) }] } : {};
  res.json(await Client.find(q).sort({ updatedAt: -1 }).limit(50).lean());
}));
clients.patch('/:id', allow('booking'), wrap(async (req, res) => res.json(await Client.findByIdAndUpdate(req.params.id, req.body, { new: true }))));

// ---------- staff ----------
export const staff = Router();
staff.get('/', wrap(async (req, res) => res.json(await Staff.find(req.query.all ? {} : { active: true }).sort({ name: 1 }).lean())));
staff.post('/', allow(), wrap(async (req, res) => {
  const { name, phone, role, dailyRate } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Name is required.' });
  res.status(201).json(await Staff.create({ name: name.trim(), phone, role, dailyRate }));
}));
staff.patch('/:id', allow(), wrap(async (req, res) => {
  const body = Object.fromEntries(['name', 'phone', 'role', 'dailyRate', 'active'].filter((k) => k in req.body).map((k) => [k, req.body[k]]));
  const s = await Staff.findByIdAndUpdate(req.params.id, body, { new: true, runValidators: true });
  if (!s) return res.status(404).json({ error: 'Staff member not found.' });
  res.json(s);
}));

// ---------- payments ----------
export const payments = Router();
payments.get('/', allow('booking', 'accountant'), wrap(async (_req, res) =>
  res.json(await Payment.find().populate({ path: 'booking', select: 'number client', populate: { path: 'client', select: 'name' } }).sort({ receivedOn: -1, createdAt: -1 }).limit(200).lean())));
payments.post('/', allow('booking', 'accountant'), wrap(async (req, res) => {
  const { booking, amount, method, reference } = req.body;
  if (!(amount > 0)) return res.status(400).json({ error: 'Enter an amount.' });
  if (method === 'M-Pesa' && !/^[A-Z0-9]{10}$/.test(String(reference || '').toUpperCase()))
    return res.status(400).json({ error: 'M-Pesa codes have 10 letters and digits.' });
  const b = await Booking.findById(booking).lean();
  if (!b) return res.status(404).json({ error: 'Booking not found.' });
  const { balance } = await summary(b);
  if (amount > balance) return res.status(400).json({ error: `That is more than the balance of KES ${balance.toLocaleString('en-KE')}.` });
  try {
    const p = await Payment.create({ booking, amount, method, reference: reference?.toUpperCase(), receivedOn: today(), receivedBy: req.user.id });
    res.status(201).json(p);
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: 'This M-Pesa code is already recorded.' });
    throw e;
  }
}));
payments.post('/:id/reverse', allow('accountant'), wrap(async (req, res) =>
  res.json(await Payment.findByIdAndUpdate(req.params.id, { reversed: true }, { new: true }))));

// ---------- stock and dashboard ----------
export const stock = Router();
stock.get('/', wrap(async (req, res) => {
  const day = isDay(req.query.date) ? req.query.date : today();
  const [all, active] = await Promise.all([Item.find({ active: true, perGuest: false }).lean(), overlapping(day, day)]);
  res.json(all.map((i) => {
    const free = freeQty(i._id, i.qtyOwned, active, day, day);
    return { ...i, booked: i.qtyOwned - free, free };
  }));
}));

export const dashboard = Router();
dashboard.get('/', wrap(async (_req, res) => {
  const t = today();
  const week = addDays(t, 7);
  const month = t.slice(0, 7);
  const [jobs, upcoming, followUps, monthPays, owing] = await Promise.all([
    Booking.find({ status: { $in: HOLDING }, from: { $lte: addDays(t, 1) }, to: { $gte: t } }).populate('client', 'name phone').populate('crew.staff', 'name').lean(),
    Booking.countDocuments({ status: { $in: [...HOLDING, 'quoted'] }, from: { $gte: t, $lte: week } }),
    Booking.find({ $or: [{ status: 'enquiry' }, { status: 'quoted', updatedAt: { $lte: new Date(Date.now() - 2 * 864e5) } }, { status: 'tentative', holdUntil: { $lte: t } }] }).populate('client', 'name phone').lean(),
    Payment.aggregate([{ $match: { reversed: false, receivedOn: { $regex: `^${month}` } } }, { $group: { _id: null, sum: { $sum: '$amount' } } }]),
    Booking.find({ status: { $in: ['confirmed', 'dispatched', 'setup', 'returned'] } }).lean()
  ]);
  const balances = await Promise.all(owing.map(summary));
  res.json({
    today: t,
    jobs,
    upcomingCount: upcoming,
    followUps,
    receivedThisMonth: monthPays[0]?.sum || 0,
    owed: balances.reduce((s, m) => s + Math.max(0, m.balance), 0)
  });
}));

function escapeRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ---------- settings (owner) ----------
export const settings = Router();
settings.get('/', wrap(async (_req, res) => res.json({ ...(await getBusiness()), smsAlerts: smsConfigured() })));
settings.put('/', allow(), wrap(async (req, res) => res.json(await saveBusiness(req.body || {}))));

// ---------- alerts: website requests since a time (polled by the staff app) ----------
export const alerts = Router();
alerts.get('/', wrap(async (req, res) => {
  const since = new Date(req.query.since || 0);
  const q = { source: 'Website', createdAt: { $gt: isNaN(since) ? new Date(0) : since } };
  const [count, latest] = await Promise.all([
    Booking.countDocuments(q),
    Booking.find(q).sort({ createdAt: -1 }).limit(5).populate('client', 'name').select('number createdAt eventType from client').lean()
  ]);
  res.json({ count, latest, now: new Date() });
}));

// ---------- backup (owner): everything in one file ----------
export const backup = Router();
backup.get('/', allow(), wrap(async (req, res) => {
  const withPhotos = req.query.photos === '1';
  const [users, staffList, items, packs, clientList, bookings, pays, expenses, counters, settingDocs, photosList] = await Promise.all([
    User.find().lean(), Staff.find().lean(), Item.find().lean(), Package.find().lean(), Client.find().lean(),
    Booking.find().lean(), Payment.find().lean(), Expense.find().lean(), Counter.find().lean(), Setting.find().lean(),
    withPhotos ? Photo.find().lean() : Photo.find().select('-data').lean()
  ]);
  const photosOut = photosList.map((p) => (p.data ? { ...p, data: Buffer.from(p.data.buffer ?? p.data).toString('base64') } : p));
  await markBackup();
  const stamp = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="acacia-backup-${stamp}${withPhotos ? '-with-photos' : ''}.json"`);
  res.send(JSON.stringify({
    app: 'acacia-tents', version: 1, exportedAt: new Date(), withPhotos,
    collections: { users, staff: staffList, items, packages: packs, clients: clientList, bookings, payments: pays, expenses, counters, settings: settingDocs, photos: photosOut }
  }));
}));
