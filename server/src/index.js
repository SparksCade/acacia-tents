import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import mongoose from 'mongoose';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { seedCatalogue } from './seedData.js';
import { requireAuth } from './middleware/auth.js';
import bookings from './routes/bookings.js';
import publicRoutes from './routes/public.js';
import { alerts, auth, backup, clients, dashboard, items, packages, payments, photos, settings, staff, stock, users } from './routes/misc.js';
import { releaseExpiredHolds } from './jobs/holds.js';

process.env.TZ ||= 'Africa/Nairobi';
if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in server/.env');

const app = express();
// Same-origin in production (server serves the web app); CLIENT_ORIGIN only matters for local dev.
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.set('trust proxy', 1); // Render sits in front; needed for per-visitor rate limits
app.use('/api/photos', express.json({ limit: '1.5mb' }));
app.use(express.json({ limit: '200kb' }));
app.use(morgan('dev'));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', auth);
app.use('/api/public', publicRoutes);
app.use('/api', requireAuth);
app.use('/api/users', users);
app.use('/api/items', items);
app.use('/api/packages', packages);
app.use('/api/photos', photos);
app.use('/api/clients', clients);
app.use('/api/staff', staff);
app.use('/api/bookings', bookings);
app.use('/api/payments', payments);
app.use('/api/stock', stock);
app.use('/api/dashboard', dashboard);
app.use('/api/settings', settings);
app.use('/api/alerts', alerts);
app.use('/api/backup', backup);

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

// Serve the built React app (client/dist) when it exists, so one Render web service runs everything.
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (fs.existsSync(dist)) {
  // Built JS/CSS have hashed names, so cache them for a year; the page itself is always re-checked,
  // so phones pick up new versions straight after a deploy. Media changes rarely: one day.
  // Staff pages get the staff app's manifest, so "Install" on /admin adds "Acacia Staff", opening at /admin.
  const indexHtml = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const staffHtml = indexHtml
    .replace('href="/manifest.webmanifest"', 'href="/admin.webmanifest"')
    .replace('content="Acacia Tents" />', 'content="Acacia Staff" />');
  app.use(express.static(dist, {
    setHeaders: (res, file) => {
      if (file.endsWith('.webmanifest')) res.setHeader('Content-Type', 'application/manifest+json');
      if (file.endsWith('index.html') || file.endsWith('sw.js') || file.endsWith('.webmanifest')) res.setHeader('Cache-Control', 'no-cache');
      else if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      else res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  }));
  app.get('*', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.type('html').send(req.path === '/admin' || req.path.startsWith('/admin/') ? staffHtml : indexHtml);
  });
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(400).json({ error: err.message });
  if (err.code === 11000) return res.status(409).json({ error: 'That record already exists.' });
  if (!err.status || err.status >= 500) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong.' });
});

const port = process.env.PORT || 4000;
if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI (your MongoDB Atlas connection string).');
await mongoose.connect(process.env.MONGODB_URI);
console.log('Connected to MongoDB');
// First start on an empty database: load the catalogue and create the owner login.
// Every start: add any catalogue items/packages that are new in the code (insert-only) and the owner login if missing.
await seedCatalogue();
app.listen(port, '0.0.0.0', () => console.log(`Acacia API on :${port}`));

// Release tentative holds that ran out, every 30 minutes.
setInterval(() => releaseExpiredHolds().catch(console.error), 30 * 60 * 1000);
releaseExpiredHolds().catch(console.error);
