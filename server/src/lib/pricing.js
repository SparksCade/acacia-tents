import { daysBetween } from './dates.js';

// Placeholder business rules from the spec. Change here (or move to Settings) once the owner confirms.
export const RULES = {
  extraDayRate: 0.5, // second and later days charged at 50%
  transportPerKm: 100, // KES per km outside Garissa town
  depositRate: 0.5, // 50% deposit confirms a booking
  maxDiscountWithoutOwner: 10, // percent
  holdDays: 3, // tentative hold before items are released
  setupDaysBefore: 1 // items leave the store the day before the event
};

/** Price of one line. `item` needs { price, perGuest }. */
export function lineTotal(item, qty, from, to) {
  if (item.perGuest) return item.price * qty;
  const days = daysBetween(from, to);
  return item.price * qty * (1 + RULES.extraDayRate * (days - 1));
}

/** Totals for a booking-like object: { from, to, lines:[{price, perGuest, qty}], transportKm, discountPct, damageCharge } */
export function totals(b) {
  const items = b.lines.reduce((s, l) => s + lineTotal(l, l.qty, b.from, b.to), 0);
  const transport = (b.transportKm || 0) * RULES.transportPerKm;
  const discount = Math.round(((items + transport) * (b.discountPct || 0)) / 100);
  const total = Math.round(items + transport - discount + (b.damageCharge || 0));
  return {
    items: Math.round(items),
    transport,
    discount,
    damage: b.damageCharge || 0,
    total,
    deposit: Math.round(total * RULES.depositRate)
  };
}
