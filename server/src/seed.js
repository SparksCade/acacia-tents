// CLI: npm run seed
import 'dotenv/config';
import mongoose from 'mongoose';
import { seedCatalogue } from './seedData.js';

await mongoose.connect(process.env.MONGODB_URI);
await seedCatalogue();
await mongoose.disconnect();
