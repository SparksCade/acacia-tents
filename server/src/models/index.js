import mongoose from 'mongoose';
import { FLOW } from '../lib/workflow.js';

const { Schema, model } = mongoose;
const day = { type: String, match: /^\d{4}-\d{2}-\d{2}$/ };
const audit = { timestamps: true };

export const ROLES = ['owner', 'booking', 'store', 'crew_lead', 'catering', 'accountant'];

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, required: true },
    active: { type: Boolean, default: true }
  },
  audit
);

const staffSchema = new Schema(
  {
    name: { type: String, required: true },
    phone: String,
    role: { type: String, default: 'crew' },
    dailyRate: { type: Number, default: 0 },
    active: { type: Boolean, default: true }
  },
  audit
);

const itemSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    category: { type: String, required: true },
    name: { type: String, required: true },
    unit: { type: String, required: true },
    price: { type: Number, required: true, min: 0 }, // KES per unit per event day (or per guest)
    perGuest: { type: Boolean, default: false }, // catering lines: no stock limit
    qtyOwned: { type: Number, default: 0, min: 0 },
    replacementCost: { type: Number, default: 0 },
    minLevel: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    showOnline: { type: Boolean, default: true },
    description: { type: String, maxlength: 400 },
    photo: { type: Schema.Types.ObjectId, ref: 'Photo' }
  },
  audit
);

const packageSchema = new Schema(
  {
    name: { type: String, required: true },
    // qty per item; perGuestQty multiplies by guest count (chairs, meals)
    items: [{ item: { type: Schema.Types.ObjectId, ref: 'Item' }, qty: Number, perGuest: Boolean }],
    active: { type: Boolean, default: true },
    showOnline: { type: Boolean, default: true },
    description: { type: String, maxlength: 400 },
    photo: { type: Schema.Types.ObjectId, ref: 'Photo' }
  },
  audit
);

const clientSchema = new Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true, index: true },
    whatsapp: String,
    kind: { type: String, enum: ['private', 'corporate', 'ngo', 'county'], default: 'private' },
    organisation: String,
    language: { type: String, enum: ['en', 'so', 'sw'], default: 'en' },
    notes: String
  },
  audit
);

const lineSchema = new Schema(
  {
    item: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    name: String, // snapshot at quote time
    price: Number, // snapshot at quote time
    perGuest: Boolean,
    qty: { type: Number, required: true, min: 0 },
    loaded: { type: Boolean, default: false },
    returnedQty: Number,
    damagedQty: { type: Number, default: 0 }
  },
  { _id: true }
);

const bookingSchema = new Schema(
  {
    number: { type: String, unique: true },
    client: { type: Schema.Types.ObjectId, ref: 'Client', required: true },
    source: { type: String, enum: ['TikTok', 'Call', 'WhatsApp', 'Walk-in', 'Referral', 'Facebook', 'Website'], default: 'Call' },
    shareToken: { type: String, unique: true, sparse: true }, // secret for the client's online quote link
    acceptedOnlineAt: Date,
    clientNotes: String, // what the client wrote on a website request
    look: { type: String, maxlength: 40 }, // décor look chosen from the gallery, e.g. 'green-gold'
    status: { type: String, enum: [...FLOW, 'lost', 'released'], default: 'enquiry', index: true },
    lostReason: String,
    eventType: String,
    venue: String,
    mapLink: String,
    siteContact: String,
    from: { ...day, required: true, index: true },
    to: { ...day, required: true, index: true },
    guests: Number,
    lines: [lineSchema],
    transportKm: { type: Number, default: 0 },
    discountPct: { type: Number, default: 0, min: 0, max: 100 },
    damageCharge: { type: Number, default: 0 },
    lpoNumber: String,
    holdUntil: day,
    crew: [{ staff: { type: Schema.Types.ObjectId, ref: 'Staff' }, lead: Boolean, attended: Boolean }],
    cateringNotes: String,
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    history: [{ at: Date, by: { type: Schema.Types.ObjectId, ref: 'User' }, from: String, to: String, note: String }]
  },
  audit
);

const paymentSchema = new Schema(
  {
    booking: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    amount: { type: Number, required: true, min: 1 },
    method: { type: String, enum: ['M-Pesa', 'Cash', 'Bank', 'Cheque'], required: true },
    reference: String, // M-Pesa code or bank ref
    receivedOn: { ...day, required: true },
    receivedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reversed: { type: Boolean, default: false }, // payments are never deleted, only reversed
    receiptSent: { type: Boolean, default: false }
  },
  audit
);
paymentSchema.index({ reference: 1 }, { unique: true, partialFilterExpression: { method: 'M-Pesa' } });

const expenseSchema = new Schema(
  {
    booking: { type: Schema.Types.ObjectId, ref: 'Booking' },
    category: { type: String, enum: ['fuel', 'casual pay', 'sub-hire', 'food', 'repairs', 'other'] },
    amount: { type: Number, required: true },
    spentOn: day,
    note: String
  },
  audit
);

// Images are small (resized in the browser to ~1400px JPEG/WebP), so they live in MongoDB with the rest.
const photoSchema = new Schema(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, enum: ['image/jpeg', 'image/webp', 'image/png'], required: true },
    width: Number,
    height: Number,
    caption: { type: String, maxlength: 140 },
    gallery: { type: Boolean, default: false }, // shown in the website gallery
    order: { type: Number, default: 0 },
    credit: { type: String, maxlength: 80 } // e.g. photographer's name, if they asked to be credited
  },
  audit
);

const counterSchema = new Schema({ _id: String, seq: Number });

// One document, _id 'business': details the owner edits on the Settings screen.
const settingSchema = new Schema(
  {
    _id: String,
    name: String, tagline: String, location: String, whatsapp: String, mpesa: String, tiktok: String, facebook: String,
    phones: [String],
    terms: [String],
    logo: String, // Photo id of the uploaded logo
    lastBackupAt: Date
  },
  { timestamps: true }
);

export const User = model('User', userSchema);
export const Staff = model('Staff', staffSchema);
export const Item = model('Item', itemSchema);
export const Package = model('Package', packageSchema);
export const Client = model('Client', clientSchema);
export const Booking = model('Booking', bookingSchema);
export const Payment = model('Payment', paymentSchema);
export const Expense = model('Expense', expenseSchema);
export const Counter = model('Counter', counterSchema);
export const Photo = model('Photo', photoSchema);
export const Setting = model('Setting', settingSchema);

export async function nextBookingNumber() {
  const c = await Counter.findByIdAndUpdate('booking', { $inc: { seq: 1 } }, { new: true, upsert: true });
  return `AC-${1000 + c.seq}`;
}
