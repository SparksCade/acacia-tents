import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import mongoose from 'mongoose';
import { requireAuth } from './middleware/auth.js';
import bookings from './routes/bookings.js';
import { auth, clients, dashboard, items, packages, payments, staff, stock, users } from './routes/misc.js';
import { releaseExpiredHolds } from './jobs/holds.js';

process.env.TZ ||= 'Africa/Nairobi';
if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in server/.env');

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', auth);
app.use('/api', requireAuth);
app.use('/api/users', users);
app.use('/api/items', items);
app.use('/api/packages', packages);
app.use('/api/clients', clients);
app.use('/api/staff', staff);
app.use('/api/bookings', bookings);
app.use('/api/payments', payments);
app.use('/api/stock', stock);
app.use('/api/dashboard', dashboard);

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(400).json({ error: err.message });
  if (err.code === 11000) return res.status(409).json({ error: 'That record already exists.' });
  console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong.' });
});

const port = process.env.PORT || 4000;
await mongoose.connect(process.env.MONGODB_URI);
app.listen(port, () => console.log(`Acacia API on :${port}`));

// Release tentative holds that ran out, every 30 minutes.
setInterval(() => releaseExpiredHolds().catch(console.error), 30 * 60 * 1000);
releaseExpiredHolds().catch(console.error);
