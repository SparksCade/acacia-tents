import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freeQty, findConflicts, crewClashes } from '../src/lib/availability.js';
import { totals, lineTotal } from '../src/lib/pricing.js';
import { checkTransition } from '../src/lib/workflow.js';

const TENT = 'tent100';
const booking = (id, from, to, qty) => ({ _id: id, from, to, lines: [{ item: TENT, qty }] });

test('stock is free when nothing overlaps', () => {
  assert.equal(freeQty(TENT, 6, [booking('a', '2026-12-10', '2026-12-10', 4)], '2026-12-20', '2026-12-20'), 6);
});

test('overlapping bookings reduce free stock', () => {
  const bs = [booking('a', '2026-12-10', '2026-12-11', 4), booking('b', '2026-12-11', '2026-12-11', 1)];
  assert.equal(freeQty(TENT, 6, bs, '2026-12-11', '2026-12-11'), 1);
});

test('the setup day before an event counts as occupied', () => {
  // Event on the 12th needs tents out on the 11th, clashing with an event that ends on the 11th.
  assert.equal(freeQty(TENT, 6, [booking('a', '2026-12-10', '2026-12-11', 5)], '2026-12-12', '2026-12-12'), 1);
});

test('a booking does not clash with itself when edited', () => {
  const b = booking('a', '2026-12-10', '2026-12-10', 6);
  assert.equal(freeQty(TENT, 6, [b], '2026-12-10', '2026-12-10', 'a'), 6);
});

test('conflicts list names the over-booked item', () => {
  const items = { [TENT]: { qtyOwned: 6, name: '100 seater', perGuest: false } };
  const c = findConflicts(booking('new', '2026-12-10', '2026-12-10', 3), items, [booking('a', '2026-12-10', '2026-12-10', 4)]);
  assert.deepEqual(c, [{ item: TENT, name: '100 seater', wanted: 3, free: 2 }]);
});

test('extra days are charged at half rate, catering per guest', () => {
  assert.equal(lineTotal({ price: 8000 }, 2, '2026-12-10', '2026-12-12'), 32000); // 2 x 8000 x (1 + 0.5 + 0.5)
  assert.equal(lineTotal({ price: 600, perGuest: true }, 300, '2026-12-10', '2026-12-12'), 180000);
});

test('totals add transport, take discount and set a 50% deposit', () => {
  const t = totals({ from: '2026-12-10', to: '2026-12-10', transportKm: 10, discountPct: 10, lines: [{ price: 8000, qty: 1 }] });
  assert.deepEqual(t, { items: 8000, transport: 1000, discount: 900, damage: 0, total: 8100, deposit: 4050 });
});

test('confirming needs the deposit, an LPO, or an owner override', () => {
  const ctx = { conflicts: [], paid: 0, totals: { total: 10000, deposit: 5000 }, isOwner: false, override: false };
  const b = { status: 'tentative' };
  assert.match(checkTransition(b, 'confirmed', ctx), /deposit/);
  assert.equal(checkTransition(b, 'confirmed', { ...ctx, paid: 5000 }), null);
  assert.equal(checkTransition({ ...b, lpoNumber: 'LPO 1' }, 'confirmed', ctx), null);
  assert.equal(checkTransition(b, 'confirmed', { ...ctx, isOwner: true, override: true }), null);
});

test('statuses cannot be skipped and jobs close only when paid', () => {
  const ctx = { conflicts: [], paid: 0, totals: { total: 10000, deposit: 5000 } };
  assert.match(checkTransition({ status: 'quoted' }, 'dispatched', ctx), /Cannot move/);
  assert.match(checkTransition({ status: 'returned' }, 'closed', ctx), /Balance/);
  assert.equal(checkTransition({ status: 'tentative' }, 'released', ctx), null);
});

test('crew on another job with overlapping dates is flagged', () => {
  const job = { _id: 'new', from: '2026-12-12', to: '2026-12-13' };
  const others = [
    { _id: 'a', number: 'AC-1', from: '2026-12-13', to: '2026-12-13', crew: [{ staff: 'yusuf' }] },
    { _id: 'b', number: 'AC-2', from: '2026-12-20', to: '2026-12-20', crew: [{ staff: 'omar' }] }
  ];
  assert.deepEqual(crewClashes(['yusuf', 'omar'], job, others), [{ staff: 'yusuf', booking: 'AC-1', from: '2026-12-13', to: '2026-12-13' }]);
  assert.deepEqual(crewClashes(['yusuf'], { ...job, _id: 'a' }, others.slice(0, 1)), []);
});

test('website shows availability words, sharing stock across same-day events', async () => {
  const { statusFor } = await import('../src/routes/public.js');
  // 6 tents owned; two weddings that day already use 2 each -> 2 free.
  const bs = [booking('a', '2026-12-19', '2026-12-19', 2), booking('b', '2026-12-19', '2026-12-19', 2)];
  const free = freeQty(TENT, 6, bs, '2026-12-19', '2026-12-19');
  assert.equal(free, 2);
  assert.equal(statusFor(free, 6, 1), 'few'); // a third event can still book, but stock is low
  assert.equal(statusFor(free, 6, 2), 'few'); // exactly enough left: still bookable, shown as limited
  assert.equal(statusFor(free, 6, 3), 'call');
  assert.equal(statusFor(6, 6, 2), 'available');
});
