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
  // Seen in the business's own videos (Dec 2026). Also bundled in the aroos packages below.
  ['carpet', 'Decoration', 'Red carpet (10 m roll)', 'roll', 2500, 6, 15000],
  ['grass', 'Decoration', 'Artificial grass floor (10 m² section)', 'section', 1500, 30, 6000],
  ['welcome', 'Decoration', 'Welcome board with names', 'board', 2500, 4, 3000],
  ['chand', 'Decoration', 'Chandelier', 'piece', 3000, 6, 25000],
  ['fstand', 'Decoration', 'Flower stand with flowers', 'stand', 800, 30, 4000],
  ['arch', 'Decoration', 'Entrance arch draping', 'arch', 6000, 3, 20000],
  ['floral', 'Decoration', 'Floral arch / flower wall', 'piece', 10000, 2, 60000],
  ['drape', 'Decoration', 'Indoor wall and window draping', 'room', 8000, 4, 30000],
  ['sofa', 'Stage', "Couple's tufted sofa", 'sofa', 5000, 2, 80000],
  ['cgold', 'Chairs', 'Gold Chiavari chair', 'chair', 200, 100, 7000],
  ['cghost', 'Chairs', 'Clear ghost chair', 'chair', 200, 60, 6000],
  ['ccross', 'Chairs', 'White cross-back chair', 'chair', 180, 100, 6000],
  ['fan', 'Power', 'Stand fan', 'fan', 500, 10, 4500],
  ['k1', 'Catering', 'Standard menu', 'guest', 600, 0, 0, true],
  ['k2', 'Catering', 'Premium menu', 'guest', 1200, 0, 0, true],
  ['k3', 'Catering', 'Tea and snacks', 'guest', 200, 0, 0, true]
];

const PACKAGES = {
  'Meeting, 100 guests': [['t100', 1], ['cp', 1, true], ['tp', 5], ['pa1', 1], ['lec', 1], ['k3', 1, true]],
  'Wedding, 300 guests': [['t200', 2], ['cc', 1, true], ['tb', 30], ['pa2', 1], ['d2', 1], ['k1', 1, true]],
  'Funeral / community': [['t100', 2], ['cp', 1, true]],
  // Looks from the gallery. Each item can also be hired on its own.
  'Aroos red & white': [['t200', 2], ['cc', 1, true], ['tb', 30], ['carpet', 2], ['grass', 6], ['arch', 1], ['fstand', 8], ['welcome', 1], ['sofa', 1], ['d2', 1], ['pa2', 1], ['fan', 4]],
  'Aroos green & gold': [['t200', 2], ['cc', 1, true], ['cgold', 12], ['tb', 30], ['carpet', 2], ['grass', 6], ['floral', 1], ['chand', 3], ['welcome', 1], ['sofa', 1], ['d2', 1], ['pa2', 1]],
  'Soodonis home setup': [['drape', 1], ['chand', 1], ['fstand', 2], ['welcome', 1]],
  'Hall decoration': [['drape', 2], ['carpet', 2], ['cc', 1, true], ['tb', 15], ['fstand', 4]]
};
const PACKAGE_TEXT = {
  'Aroos red & white': 'Red carpet entrance, draped arch, red-and-white stage with the couple\'s sofa, grass floor and covered chairs.',
  'Aroos green & gold': 'Green-and-white tent with chandeliers, a floral arch, gold head-table chairs and green linen.',
  'Soodonis home setup': 'Draped wall, chandelier, flower stands and a welcome board, set up in your home.',
  'Hall decoration': 'Wall draping, red carpet aisle, covered chairs and flowers for a hall or large room.'
};

/** Upserts the catalogue and packages, and creates the owner login if missing. Safe to run on every start. */
export async function seedCatalogue() {
  const ids = {};
  // Insert-only: adds what's missing, never overwrites prices, names or counts the owner has edited.
  for (const [code, category, name, unit, price, qtyOwned, replacementCost, perGuest = false] of CATALOGUE) {
    const it = await Item.findOneAndUpdate(
      { code },
      { $setOnInsert: { code, category, name, unit, price, qtyOwned, replacementCost, perGuest } },
      { upsert: true, new: true }
    );
    ids[code] = it._id;
  }
  for (const [name, lines] of Object.entries(PACKAGES)) {
    if (await Package.exists({ name })) continue;
    await Package.create({ name, description: PACKAGE_TEXT[name], items: lines.map(([code, qty, perGuest]) => ({ item: ids[code], qty, perGuest: Boolean(perGuest) })) });
  }
  const phone = process.env.SEED_OWNER_PHONE;
  if (phone && !(await User.exists({ phone }))) {
    await User.create({ name: 'Owner', phone, role: 'owner', passwordHash: await bcrypt.hash(process.env.SEED_OWNER_PASSWORD, 10) });
    console.log(`Owner login created for ${phone}. Change the password after first sign-in.`);
  }
  console.log(`Catalogue: ${CATALOGUE.length} items, ${Object.keys(PACKAGES).length} packages.`);
}
