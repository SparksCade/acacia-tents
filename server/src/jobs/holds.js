import { Booking } from '../models/index.js';
import { today } from '../lib/dates.js';

/** Tentative bookings whose hold date has passed go back to stock (spec B4). */
export async function releaseExpiredHolds() {
  const t = today();
  const expired = await Booking.find({ status: 'tentative', holdUntil: { $lt: t } });
  for (const b of expired) {
    b.history.push({ at: new Date(), from: 'tentative', to: 'released', note: 'hold expired' });
    b.status = 'released';
    await b.save();
  }
  return expired.length;
}
