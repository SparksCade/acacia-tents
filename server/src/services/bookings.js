import { Booking, Item, Payment } from '../models/index.js';
import { HOLDING, findConflicts, occupiedDays } from '../lib/availability.js';
import { totals } from '../lib/pricing.js';

/** Active bookings that overlap [from, to] including setup days. */
export async function overlapping(from, to) {
  const days = occupiedDays(from, to);
  const first = days[0];
  // b overlaps if b.from-1 <= to and b.to >= first; use b.from <= to+1 as a cheap index filter, then exact check in JS.
  return Booking.find({ status: { $in: HOLDING }, to: { $gte: first }, from: { $lte: addOne(to) } })
    .select('from to lines status number crew')
    .lean();
}

function addOne(day) {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(y, m - 1, d + 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export async function itemMap(ids) {
  const items = await Item.find(ids ? { _id: { $in: ids } } : {}).lean();
  return Object.fromEntries(items.map((i) => [String(i._id), i]));
}

export async function conflictsFor(booking) {
  const ids = booking.lines.map((l) => l.item?._id ?? l.item);
  const [items, others] = await Promise.all([itemMap(ids), overlapping(booking.from, booking.to)]);
  return findConflicts(booking, items, others);
}

export async function paidFor(bookingId) {
  const r = await Payment.aggregate([
    { $match: { booking: bookingId, reversed: false } },
    { $group: { _id: null, sum: { $sum: '$amount' } } }
  ]);
  return r[0]?.sum || 0;
}

export async function summary(booking) {
  const t = totals(booking);
  const paid = await paidFor(booking._id);
  return { ...t, paid, balance: t.total - paid };
}

/** Builds booking lines with price snapshots from the catalogue. */
export async function buildLines(rawLines) {
  const items = await itemMap(rawLines.map((l) => l.item));
  return rawLines
    .filter((l) => l.qty > 0)
    .map((l) => {
      const it = items[String(l.item)];
      if (!it) throw Object.assign(new Error('Unknown item in quote.'), { status: 400 });
      // Prices always come from the catalogue; discounts go through discountPct.
      return { item: it._id, name: it.name, price: it.price, perGuest: it.perGuest, qty: Number(l.qty) };
    });
}

/** Gives a booking a secret token for its online quote link (created once, then reused). */
export async function ensureShareToken(booking) {
  if (!booking.shareToken) {
    const { randomBytes } = await import('node:crypto');
    booking.shareToken = randomBytes(18).toString('base64url');
    await booking.save();
  }
  return booking.shareToken;
}

export async function paymentsFor(bookingId) {
  return Payment.find({ booking: bookingId, reversed: false }).sort({ receivedOn: 1, createdAt: 1 }).lean();
}

/** Which document fits the booking's stage when the caller doesn't say. */
export function defaultDocType(status) {
  if (['enquiry', 'quoted', 'tentative', 'lost', 'released'].includes(status)) return 'quote';
  return 'confirmation';
}

/** QR code (PNG) pointing at the client's online page. */
export async function qrFor(url) {
  const QRCode = (await import('qrcode')).default;
  return QRCode.toBuffer(url, { margin: 1, width: 300, errorCorrectionLevel: 'M', color: { dark: '#0f3f2e', light: '#ffffff' } });
}
