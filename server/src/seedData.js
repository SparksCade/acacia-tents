// Loads the placeholder catalogue and an owner login. Safe to re-run: items are upserted by code.
import bcrypt from 'bcryptjs';
import { Item, Package, User } from './models/index.js';

// [code, category, name, unit, price KES, qty owned (sample), replacement cost, perGuest]
const CATALOGUE = [
  ['t50', 'Tents', 'Marquee tent, 50 seater', 'tent', 5000, 4, 120000],
  ['t100', 'Tents', 'Marquee tent, 100 seater', 'tent', 8000, 6, 200000],
  ['t200', 'Tents', 'Marquee tent, 200 seater', 'tent', 15000, 3, 380000],
  ['pag', 'Tents', 'Pagoda tent 3 x 3 m', 'tent', 3000, 8, 60000],
  ['wall', 'Tents', 'Side walls / drapes', 'tent', 1500, 10, 15000],
  ['cp', 'Chairs', 'Plastic chair', 'chair', 20, 800, 900],
  ['cc', 'Chairs', 'Chair with cover and sash', 'chair', 60, 400, 1500],
  ['cv', 'Chairs', 'VIP Chiavari chair', 'chair', 150, 100, 6000],
  ['tp', 'Tables', 'Plastic table', 'table', 150, 80, 4500],
  ['tb', 'Tables', 'Banquet table with cloth', 'table', 400, 40, 9000],
  ['tc', 'Tables', 'Cocktail table', 'table', 500, 10, 8000],
  ['pa1', 'Sound', 'Basic PA set', 'set', 8000, 2, 150000],
  ['pa2', 'Sound', 'Full PA with operator', 'set', 15000, 2, 350000],
  ['mic', 'Sound', 'Wireless microphone', 'mic', 1000, 8, 12000],
  ['tv55', 'Screens', 'TV 55 inch with stand', 'TV', 5000, 3, 70000],
  ['tv65', 'Screens', 'TV 65 inch with stand', 'TV', 8000, 2, 110000],
  ['pod', 'Stage', 'Podium (raised platform)', 'podium', 5000, 2, 80000],
  ['lec', 'Stage', 'Podium stand (lectern)', 'stand', 2000, 3, 25000],
  ['d1', 'Decoration', 'Basic decor', 'event', 15000, 3, 0],
  ['d2', 'Decoration', 'Aroos / nikah stage decor', 'event', 40000, 2, 0],
  ['d3', 'Decoration', 'Premium wedding decor', 'event', 80000, 1, 0],
  ['gen', 'Power', 'Generator with fuel', 'day', 6000, 2, 250000],
  ['k1', 'Catering', 'Standard menu', 'guest', 600, 0, 0, true],
  ['k2', 'Catering', 'Premium menu', 'guest', 1200, 0, 0, true],
  ['k3', 'Catering', 'Tea and snacks', 'guest', 200, 0, 0, true]
];

const PACKAGES = {
  'Meeting, 100 guests': [['t100', 1], ['cp', 1, true], ['tp', 5], ['pa1', 1], ['lec', 1], ['k3', 1, true]],
  'Wedding, 300 guests': [['t200', 2], ['cc', 1, true], ['tb', 30], ['pa2', 1], ['d2', 1], ['k1', 1, true]],
  'Funeral / community': [['t100', 2], ['cp', 1, true]]
};

/** Upserts the catalogue and packages, and creates the owner login if missing. Safe to run on every start. */
export async function seedCatalogue() {
  const ids = {};
  for (const [code, category, name, unit, price, qtyOwned, replacementCost, perGuest = false] of CATALOGUE) {
    const it = await Item.findOneAndUpdate(
      { code },
      { $set: { category, name, unit, perGuest, replacementCost }, $setOnInsert: { price, qtyOwned } },
      { upsert: true, new: true }
    );
    ids[code] = it._id;
  }
  for (const [name, lines] of Object.entries(PACKAGES)) {
    await Package.findOneAndUpdate(
      { name },
      { name, items: lines.map(([code, qty, perGuest]) => ({ item: ids[code], qty, perGuest: Boolean(perGuest) })) },
      { upsert: true }
    );
  }
  const phone = process.env.SEED_OWNER_PHONE;
  if (phone && !(await User.exists({ phone }))) {
    await User.create({ name: 'Owner', phone, role: 'owner', passwordHash: await bcrypt.hash(process.env.SEED_OWNER_PASSWORD, 10) });
    console.log(`Owner login created for ${phone}. Change the password after first sign-in.`);
  }
  console.log(`Catalogue: ${CATALOGUE.length} items, ${Object.keys(PACKAGES).length} packages.`);
}
