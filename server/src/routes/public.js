import { Router } from 'express';
import { Booking, Client, Item, Package, Photo, nextBookingNumber } from '../models/index.js';
import { wrap } from '../middleware/auth.js';
import { conflictsFor, defaultDocType, overlapping, paidFor, paymentsFor, qrFor, summary } from '../services/bookings.js';
import { freeQty } from '../lib/availability.js';
import { bookingPdf, DOC_TYPES } from '../services/pdf.js';
import { checkTransition } from '../lib/workflow.js';
import { lineTotal, RULES, totals } from '../lib/pricing.js';
import { addDays, isDay, today } from '../lib/dates.js';
import { getBusiness, getLogo } from '../services/settings.js';
import { sendSms } from '../services/notify.js';

// Routes anyone can call, without signing in. Never return staff-only data here.
const r = Router();

async function publicBiz() { const { lastBackupAt, ...biz } = await getBusiness(); return biz; }

async function byToken(token) {
  if (!token || token.length < 20) return null;
  return Booking.findOne({ shareToken: token }).populate('client', 'name phone organisation');
}

r.get('/business', wrap(async (_req, res) => { const { lastBackupAt, ...biz } = await getBusiness(); res.json(biz); }));

r.get('/quotes/:token', wrap(async (req, res) => {
  const b = await byToken(req.params.token);
  if (!b) return res.status(404).json({ error: 'This quote link is not valid. Please contact us.' });
  const money = await summary(b);
  res.json({
    number: b.number,
    status: b.status,
    client: { name: b.client?.name, organisation: b.client?.organisation },
    eventType: b.eventType, venue: b.venue, from: b.from, to: b.to, guests: b.guests,
    holdUntil: b.status === 'tentative' ? b.holdUntil : null,
    lines: b.lines.map((l) => ({ name: l.name, qty: l.qty, price: l.price, perGuest: l.perGuest, amount: lineTotal(l, l.qty, b.from, b.to) })),
    discountPct: b.discountPct,
    money: { items: money.items, transport: money.transport, discount: money.discount, damage: money.damage, total: money.total, deposit: money.deposit, paid: money.paid, balance: money.balance },
    canAccept: b.status === 'quoted',
    acceptedOnlineAt: b.acceptedOnlineAt,
    business: await publicBiz()
  });
}));

r.get('/quotes/:token/pdf', wrap(async (req, res) => {
  const b = await byToken(req.params.token);
  if (!b) return res.status(404).json({ error: 'This quote link is not valid.' });
  // Clients only ever get their own quote, confirmation or receipt, never the crew job sheet.
  const type = ['quote', 'confirmation', 'receipt'].includes(req.query.type) ? req.query.type : defaultDocType(b.status);
  const biz = await getBusiness();
  const url = `${biz.publicUrl}/q/${req.params.token}`;
  const [money, payments, logo, qr] = await Promise.all([summary(b), paymentsFor(b._id), getLogo(), qrFor(url)]);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${b.number}-${type}.pdf"`);
  bookingPdf(res, { b, money, payments, type, biz, logo, qr, quoteUrl: type === 'quote' ? url : null, pageUrl: url });
}));

// The client accepts the quote: items are held for RULES.holdDays, staff confirm on deposit.
r.post('/quotes/:token/accept', wrap(async (req, res) => {
  const b = await byToken(req.params.token);
  if (!b) return res.status(404).json({ error: 'This quote link is not valid.' });
  if (b.status !== 'quoted') return res.status(409).json({ error: b.status === 'tentative' || b.acceptedOnlineAt ? 'You have already accepted this quote.' : 'This quote can no longer be accepted online. Please call us.' });
  const ctx = { conflicts: await conflictsFor(b), paid: await paidFor(b._id), totals: totals(b), isOwner: false, override: false };
  const err = checkTransition(b, 'tentative', ctx);
  if (err) return res.status(409).json({ error: 'Some items are no longer available on your date. We will call you to adjust the quote.' });
  b.history.push({ at: new Date(), from: 'quoted', to: 'tentative', note: 'accepted online by client' });
  b.status = 'tentative';
  b.holdUntil = addDays(today(), RULES.holdDays);
  b.acceptedOnlineAt = new Date();
  await b.save();
  res.json({ ok: true, holdUntil: b.holdUntil });
}));

// ---------- photos ----------
r.get('/photos/:id', wrap(async (req, res) => {
  const p = await Photo.findById(req.params.id).lean().catch(() => null);
  if (!p) return res.status(404).end();
  res.setHeader('Content-Type', p.contentType);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.end(p.data.buffer ? Buffer.from(p.data.buffer) : p.data);
}));

// ---------- catalogue with availability ----------
/**
 * Availability words, never exact counts: 'available', 'few' (limited), 'call' (none left / ask us).
 * Works across every booking that day, so several events can share stock on one date.
 */
export function statusFor(free, owned, needed = 1) {
  if (free <= 0 || needed > free) return 'call';
  if (free - needed < Math.max(1, Math.ceil(owned * 0.2))) return 'few';
  return 'available';
}

r.get('/catalogue', wrap(async (req, res) => {
  const from = isDay(req.query.from) ? req.query.from : null;
  const to = isDay(req.query.to) && req.query.to >= (from || '') ? req.query.to : from;
  const guests = Math.min(5000, Math.max(0, Number(req.query.guests) || 0));
  const [items, packs, gallery, active] = await Promise.all([
    Item.find({ active: true, showOnline: { $ne: false } }).sort({ category: 1, price: 1 }).lean(),
    Package.find({ active: true, showOnline: { $ne: false } }).populate('items.item').lean(),
    Photo.find({ gallery: true }).select('caption width height credit order').sort({ order: 1, createdAt: -1 }).limit(24).lean(),
    from ? overlapping(from, to) : []
  ]);
  const free = (it) => (it.perGuest ? Infinity : freeQty(it._id, it.qtyOwned, active, from, to));
  res.json({
    from, to, guests,
    items: items.map((it) => ({
      id: it._id, name: it.name, category: it.category, unit: it.unit, description: it.description, photo: it.photo, perGuest: it.perGuest,
      status: from ? (it.perGuest ? 'available' : statusFor(free(it), it.qtyOwned)) : null
    })),
    packages: packs.map((p) => {
      const parts = p.items.filter((x) => x.item && x.item.active);
      let status = from ? 'available' : null;
      if (from) for (const x of parts) {
        if (x.item.perGuest) continue;
        const need = x.perGuest ? Math.max(1, guests) * x.qty : x.qty;
        const st = statusFor(free(x.item), x.item.qtyOwned, need);
        if (st === 'call' || (st === 'few' && status === 'available')) status = st;
        if (status === 'call') break;
      }
      return { id: p._id, name: p.name, description: p.description, photo: p.photo, status, includes: parts.map((x) => x.item.name) };
    }),
    gallery
  });
}));

// ---------- booking requests from the website ----------
const hits = new Map(); // ip -> [timestamps]; simple guard against floods
function rateLimited(ip, max = 5, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > max;
}
export const LOOKS = ['red-white', 'green-gold', 'orange-white', 'corporate', 'hall', 'home'];
const clean = (s, n = 120) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

r.post('/requests', wrap(async (req, res) => {
  const b = req.body || {};
  if (b.website) return res.status(201).json({ number: 'AC-0000' }); // honeypot: bots fill hidden fields
  if (rateLimited(req.ip)) return res.status(429).json({ error: 'Too many requests. Please call or WhatsApp us.' });
  const name = clean(b.name, 80);
  const phone = clean(b.phone, 20).replace(/[^0-9+ ]/g, '');
  if (name.length < 2 || phone.replace(/\D/g, '').length < 9) return res.status(400).json({ error: 'Please give your name and a phone number we can call.' });
  if (!isDay(b.from) || b.from < today()) return res.status(400).json({ error: 'Choose your event date.' });
  const to = isDay(b.to) && b.to >= b.from ? b.to : b.from;
  if (to > addDays(b.from, 14)) return res.status(400).json({ error: 'For events longer than two weeks, please call us.' });
  const guests = Math.min(5000, Math.max(0, Number(b.guests) || 0));

  // Expand packages into items, then merge with single items. Only items shown online are accepted.
  const want = new Map();
  const add = (id, qty) => { if (qty > 0) want.set(String(id), (want.get(String(id)) || 0) + Math.min(5000, Math.round(qty))); };
  const pkgIds = (Array.isArray(b.packages) ? b.packages : []).slice(0, 10).map(String);
  const pkgs = pkgIds.length ? await Package.find({ _id: { $in: pkgIds }, active: true, showOnline: { $ne: false } }).lean() : [];
  for (const p of pkgs) for (const x of p.items) add(x.item, x.perGuest ? Math.max(1, guests) * x.qty : x.qty);
  for (const l of (Array.isArray(b.lines) ? b.lines : []).slice(0, 60)) add(l.item, Number(l.qty) || 0);
  const items = await Item.find({ _id: { $in: [...want.keys()].filter((id) => /^[a-f0-9]{24}$/.test(id)) }, active: true, showOnline: { $ne: false } }).lean();
  if (!items.length) return res.status(400).json({ error: 'Add at least one item or package to your event list.' });
  const lines = items.map((it) => ({ item: it._id, name: it.name, price: it.price, perGuest: it.perGuest, qty: want.get(String(it._id)) }));

  let client = await Client.findOne({ phone });
  if (!client) client = await Client.create({ name, phone });
  const booking = await Booking.create({
    number: await nextBookingNumber(),
    client: client._id,
    source: 'Website',
    status: 'enquiry',
    eventType: clean(b.eventType, 60) || 'Event',
    venue: clean(b.venue, 120),
    from: b.from, to, guests,
    lines,
    look: LOOKS.includes(b.look) ? b.look : undefined,
    clientNotes: [pkgs.length ? `Packages chosen: ${pkgs.map((p) => p.name).join(', ')}.` : '', clean(b.notes, 600)].filter(Boolean).join(' '),
    history: [{ at: new Date(), to: 'created', note: 'website request' }]
  });
  res.status(201).json({ number: booking.number });
  // Alert the owner by SMS if configured; never delays or fails the client's request.
  sendSms(`New website request ${booking.number}: ${name}, ${phone}. ${booking.eventType} on ${b.from}, ${guests} guests.${booking.look ? ` Look: ${booking.look}.` : ''} Open the staff app to quote.`).catch(() => {});
}));

export default r;
