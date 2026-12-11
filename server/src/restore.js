// Restore a backup made from Settings → Download backup.
//   node src/restore.js path/to/acacia-backup.json --yes            (only into an empty database)
//   node src/restore.js path/to/acacia-backup.json --yes --replace  (wipes the database first)
import 'dotenv/config';
import fs from 'node:fs';
import mongoose from 'mongoose';
import { Booking, Client, Counter, Expense, Item, Package, Payment, Photo, Setting, Staff, User } from './models/index.js';

const [file] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const yes = process.argv.includes('--yes');
const replace = process.argv.includes('--replace');
if (!file || !yes) {
  console.log('Usage: node src/restore.js <backup.json> --yes [--replace]');
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(file, 'utf8'));
if (data.app !== 'acacia-tents' || !data.collections) throw new Error('This is not an Acacia backup file.');

const MODELS = { users: User, staff: Staff, items: Item, packages: Package, clients: Client, bookings: Booking, payments: Payment, expenses: Expense, counters: Counter, settings: Setting, photos: Photo };

await mongoose.connect(process.env.MONGODB_URI);
const existing = await Booking.estimatedDocumentCount() + await Item.estimatedDocumentCount();
if (existing && !replace) {
  console.log('The database is not empty. Add --replace to wipe it and restore the backup.');
  process.exit(1);
}
for (const [key, Model] of Object.entries(MODELS)) {
  let rows = data.collections[key] || [];
  if (key === 'photos') {
    rows = rows.filter((p) => p.data).map((p) => ({ ...p, data: Buffer.from(p.data, 'base64') }));
    if (!data.withPhotos) console.log('This backup has no photo files; photos are skipped.');
  }
  if (replace) await Model.deleteMany({});
  if (rows.length) await Model.insertMany(rows, { ordered: false });
  console.log(`${key}: ${rows.length}`);
}
console.log(`Restored backup from ${data.exportedAt}.`);
await mongoose.disconnect();
