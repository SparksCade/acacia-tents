import { Router } from 'express';
import { Booking, Client, nextBookingNumber } from '../models/index.js';
import { allow, wrap } from '../middleware/auth.js';
import { buildLines, conflictsFor, defaultDocType, ensureShareToken, overlapping, paidFor, paymentsFor, qrFor, summary } from '../services/bookings.js';
import { bookingPdf, DOC_TYPES, jobSheetPdf } from '../services/pdf.js';
import { getBusiness, getLogo } from '../services/settings.js';
import { crewClashes } from '../lib/availability.js';
import { Staff } from '../models/index.js';
import { checkTransition } from '../lib/workflow.js';
import { RULES, totals } from '../lib/pricing.js';
import { addDays, isDay, today } from '../lib/dates.js';

const r = Router();
const EDITABLE = ['enquiry', 'quoted', 'tentative'];

function validate(body) {
  if (!isDay(body.from) || !isDay(body.to) || body.to < body.from) return 'Choose valid event dates.';
  if (!Array.isArray(body.lines)) return 'Add at least one item.';
  if (body.discountPct != null && (body.discountPct < 0 || body.discountPct > 100)) return 'Discount must be 0 to 100%.';
  return null;
}

async function resolveClient(body) {
  if (body.clientId) return body.clientId;
  const c = body.client || {};
  if (!c.name || !c.phone) throw Object.assign(new Error('Client name and phone are required.'), { status: 400 });
  const existing = await Client.findOne({ phone: c.phone });
  return existing ? existing._id : (await Client.create(c))._id;
}

// List, optionally by status or date range: /api/bookings?status=open&from=2026-12-01&to=2026-12-31
r.get('/', wrap(async (req, res) => {
  const q = {};
  const { status, from, to } = req.query;
  if (status === 'open') q.status = { $nin: ['closed', 'lost', 'released'] };
  else if (status) q.status = status;
  if (isDay(from)) q.to = { $gte: from };
  if (isDay(to)) q.from = { $lte: to };
  const list = await Booking.find(q).populate('client', 'name phone kind').sort({ from: 1 }).lean();
  const withMoney = await Promise.all(list.map(async (b) => ({ ...b, money: await summary(b) })));
  res.json(withMoney);
}));

r.get('/:id', wrap(async (req, res) => {
  const b = await Booking.findById(req.params.id).populate('client').populate('crew.staff', 'name phone').lean();
  if (!b) return res.status(404).json({ error: 'Booking not found.' });
  const crewIds = (b.crew || []).map((c) => c.staff?._id ?? c.staff);
  const crewWarnings = crewIds.length ? crewClashes(crewIds, b, await overlapping(b.from, b.to)) : [];
  res.json({ ...b, money: await summary(b), conflicts: await conflictsFor(b), crewWarnings });
}));

// Check a draft quote without saving: returns totals and any stock clashes.
r.post('/check', wrap(async (req, res) => {
  const err = validate(req.body);
  if (err) return res.status(400).json({ error: err });
  const draft = { ...req.body, _id: req.body._id, lines: await buildLines(req.body.lines) };
  res.json({ totals: totals(draft), conflicts: await conflictsFor(draft) });
}));

// Create an enquiry or quote.
r.post('/', allow('booking'), wrap(async (req, res) => {
  const err = validate(req.body);
  if (err) return res.status(400).json({ error: err });
  if ((req.body.discountPct || 0) > RULES.maxDiscountWithoutOwner && req.user.role !== 'owner')
    return res.status(403).json({ error: `Discounts above ${RULES.maxDiscountWithoutOwner}% need the owner.` });
  const b = await Booking.create({
    ...pick(req.body),
    number: await nextBookingNumber(),
    client: await resolveClient(req.body),
    lines: await buildLines(req.body.lines),
    status: req.body.lines.length ? 'quoted' : 'enquiry',
    assignedTo: req.user.id,
    history: [{ at: new Date(), by: req.user.id, to: 'created' }]
  });
  res.status(201).json(b);
}));

// Edit while still a quote or tentative.
r.patch('/:id', allow('booking'), wrap(async (req, res) => {
  const b = await Booking.findById(req.params.id);
  if (!b) return res.status(404).json({ error: 'Booking not found.' });
  if (!EDITABLE.includes(b.status) && req.user.role !== 'owner')
    return res.status(409).json({ error: 'Confirmed bookings can only be changed by the owner.' });
  const next = { ...b.toObject(), ...pick(req.body) };
  const err = validate({ ...next, lines: req.body.lines ?? next.lines });
  if (err) return res.status(400).json({ error: err });
  if ((next.discountPct || 0) > RULES.maxDiscountWithoutOwner && req.user.role !== 'owner')
    return res.status(403).json({ error: `Discounts above ${RULES.maxDiscountWithoutOwner}% need the owner.` });
  Object.assign(b, pick(req.body));
  if (req.body.lines) b.lines = await buildLines(req.body.lines);
  if (b.status !== 'quoted' && b.status !== 'enquiry') {
    const clash = await conflictsFor(b);
    if (clash.length) return res.status(409).json({ error: 'Not enough stock on these dates.', conflicts: clash });
  }
  if (b.status === 'enquiry' && b.lines.length) b.status = 'quoted';
  b.history.push({ at: new Date(), by: req.user.id, note: 'edited' });
  await b.save();
  res.json(b);
}));

// Move along the workflow: { to: 'confirmed', override?: true, reason?: '...' }
r.post('/:id/status', wrap(async (req, res) => {
  const b = await Booking.findById(req.params.id);
  if (!b) return res.status(404).json({ error: 'Booking not found.' });
  const to = req.body.to;
  const ctx = {
    conflicts: ['tentative', 'confirmed'].includes(to) ? await conflictsFor(b) : [],
    paid: await paidFor(b._id),
    totals: totals(b),
    isOwner: req.user.role === 'owner',
    override: req.body.override === true
  };
  const err = checkTransition(b, to, ctx);
  if (err) return res.status(409).json({ error: err, conflicts: ctx.conflicts });
  if (to === 'tentative') b.holdUntil = addDays(today(), RULES.holdDays);
  if (to === 'lost') b.lostReason = req.body.reason || 'not given';
  b.history.push({ at: new Date(), by: req.user.id, from: b.status, to, note: req.body.reason });
  b.status = to;
  await b.save();
  res.json(b);
}));

// Store keeper: tick load-out, record returns and damage.
r.post('/:id/lines/:lineId', allow('store', 'crew_lead'), wrap(async (req, res) => {
  const b = await Booking.findById(req.params.id).populate('lines.item', 'replacementCost');
  if (!b) return res.status(404).json({ error: 'Booking not found.' });
  const line = b.lines.id(req.params.lineId);
  if (!line) return res.status(404).json({ error: 'Line not found.' });
  for (const k of ['loaded', 'returnedQty', 'damagedQty']) if (k in req.body) line[k] = req.body[k];
  b.damageCharge = b.lines.reduce((s, l) => s + (l.damagedQty || 0) * (l.item?.replacementCost || 0), 0);
  await b.save();
  res.json(b);
}));

// Assign crew and record attendance: { crew: [{ staff, lead, attended }] }. Returns warnings for double-booked people.
r.post('/:id/crew', allow('booking', 'crew_lead'), wrap(async (req, res) => {
  const b = await Booking.findById(req.params.id);
  if (!b) return res.status(404).json({ error: 'Booking not found.' });
  if (['closed', 'lost', 'released'].includes(b.status)) return res.status(409).json({ error: 'This job is finished.' });
  const crew = Array.isArray(req.body.crew) ? req.body.crew : [];
  const ids = [...new Set(crew.map((c) => String(c.staff)))];
  const known = await Staff.countDocuments({ _id: { $in: ids } });
  if (known !== ids.length) return res.status(400).json({ error: 'Unknown staff member.' });
  b.crew = ids.map((id) => {
    const c = crew.find((x) => String(x.staff) === id);
    return { staff: id, lead: Boolean(c.lead), attended: Boolean(c.attended) };
  });
  b.history.push({ at: new Date(), by: req.user.id, note: 'crew updated' });
  await b.save();
  const warnings = crewClashes(ids, b, await overlapping(b.from, b.to));
  res.json({ crew: b.crew, warnings });
}));

// Private link the client opens to view, download and accept the quote.
r.post('/:id/share', allow('booking'), wrap(async (req, res) => {
  const b = await Booking.findById(req.params.id);
  if (!b) return res.status(404).json({ error: 'Booking not found.' });
  const token = await ensureShareToken(b);
  const biz = await getBusiness();
  res.json({ token, url: `${biz.publicUrl}/q/${token}` });
}));

// Branded PDF: ?type=quote|confirmation|receipt|jobsheet (defaults by status). Job sheet is staff-only.
r.get('/:id/pdf', wrap(async (req, res) => {
  const b = await Booking.findById(req.params.id).populate('client').populate('crew.staff', 'name');
  if (!b) return res.status(404).json({ error: 'Booking not found.' });
  const type = DOC_TYPES[req.query.type] ? req.query.type : defaultDocType(b.status);
  const [biz, logo] = [await getBusiness(), await getLogo()];
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${b.number}-${type}.pdf"`);
  if (type === 'jobsheet') {
    const crew = (b.crew || []).filter((c) => c.staff).map((c) => ({ name: c.staff.name, lead: c.lead }));
    return jobSheetPdf(res, { b, biz, logo, crew });
  }
  const token = await ensureShareToken(b);
  const url = `${biz.publicUrl}/q/${token}`;
  const [money, payments, qr] = await Promise.all([summary(b), paymentsFor(b._id), qrFor(url)]);
  bookingPdf(res, { b, money, payments, type, biz, logo, qr, quoteUrl: type === 'quote' ? url : null, pageUrl: url });
}));

function pick(body) {
  const keys = ['source', 'eventType', 'venue', 'mapLink', 'siteContact', 'from', 'to', 'guests', 'transportKm', 'discountPct', 'lpoNumber', 'cateringNotes', 'look'];
  return Object.fromEntries(keys.filter((k) => k in body).map((k) => [k, body[k]]));
}

export default r;
