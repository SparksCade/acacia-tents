import { addDays, eachDay } from './dates.js';
import { RULES } from './pricing.js';

// Statuses that hold stock. Tentative holds items until the hold expires.
export const HOLDING = ['tentative', 'confirmed', 'dispatched', 'setup'];

/** The days an event occupies stock, including the setup day(s) before it. */
export function occupiedDays(from, to) {
  return eachDay(addDays(from, -RULES.setupDaysBefore), to);
}

/**
 * Pure function: how many of `itemId` are free across [from, to].
 * bookings: [{ _id, from, to, lines:[{ item, qty }] }] already filtered to HOLDING statuses.
 */
export function freeQty(itemId, owned, bookings, from, to, excludeId) {
  const id = String(itemId);
  let peak = 0;
  for (const day of occupiedDays(from, to)) {
    let used = 0;
    for (const b of bookings) {
      if (excludeId && String(b._id) === String(excludeId)) continue;
      if (day < addDays(b.from, -RULES.setupDaysBefore) || day > b.to) continue;
      for (const l of b.lines) if (String(l.item?._id ?? l.item) === id) used += l.qty;
    }
    peak = Math.max(peak, used);
  }
  return owned - peak;
}

/** Lines that would over-book stock. items: map of id -> { qtyOwned, perGuest, name } */
export function findConflicts(booking, items, bookings) {
  const out = [];
  for (const l of booking.lines) {
    const it = items[String(l.item?._id ?? l.item)];
    if (!it || it.perGuest) continue;
    const free = freeQty(l.item?._id ?? l.item, it.qtyOwned, bookings, booking.from, booking.to, booking._id);
    if (l.qty > free) out.push({ item: String(l.item?._id ?? l.item), name: it.name, wanted: l.qty, free });
  }
  return out;
}
