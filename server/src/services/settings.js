import { Photo, Setting } from '../models/index.js';
import { BUSINESS } from '../config/business.js';

// Business details editable by the owner (Settings screen). Code defaults fill any gap.
export const EDITABLE = ['name', 'tagline', 'location', 'phones', 'whatsapp', 'mpesa', 'terms', 'tiktok', 'facebook', 'logo'];
let cache = null;
let cachedAt = 0;

export async function getBusiness() {
  if (cache && Date.now() - cachedAt < 30_000) return cache;
  const doc = (await Setting.findById('business').lean()) || {};
  const saved = Object.fromEntries(EDITABLE.filter((k) => doc[k] != null && !(Array.isArray(doc[k]) && !doc[k].length)).map((k) => [k, doc[k]]));
  cache = { ...BUSINESS, ...saved, publicUrl: BUSINESS.publicUrl, lastBackupAt: doc.lastBackupAt || null };
  cachedAt = Date.now();
  return cache;
}

export async function saveBusiness(patch) {
  const clean = {};
  const str = (v, n) => String(v ?? '').trim().slice(0, n);
  if ('name' in patch) clean.name = str(patch.name, 80);
  if ('tagline' in patch) clean.tagline = str(patch.tagline, 120);
  if ('location' in patch) clean.location = str(patch.location, 120);
  if ('mpesa' in patch) clean.mpesa = str(patch.mpesa, 200);
  if ('tiktok' in patch) clean.tiktok = str(patch.tiktok, 200);
  if ('facebook' in patch) clean.facebook = str(patch.facebook, 200);
  if ('whatsapp' in patch) {
    const d = String(patch.whatsapp).replace(/\D/g, '');
    clean.whatsapp = d.startsWith('0') ? '254' + d.slice(1) : d;
    if (!/^254\d{9}$/.test(clean.whatsapp)) throw Object.assign(new Error('WhatsApp number should look like 0720 500 057.'), { status: 400 });
  }
  if ('phones' in patch) clean.phones = (Array.isArray(patch.phones) ? patch.phones : String(patch.phones).split(/[,/\n]/)).map((p) => str(p, 20)).filter(Boolean).slice(0, 4);
  if ('terms' in patch) clean.terms = (Array.isArray(patch.terms) ? patch.terms : String(patch.terms).split('\n')).map((t) => str(t, 300)).filter(Boolean).slice(0, 12);
  if ('logo' in patch) {
    const id = String(patch.logo || '');
    if (id && !(/^[a-f0-9]{24}$/.test(id) && (await Photo.exists({ _id: id })))) throw Object.assign(new Error('Upload the logo again.'), { status: 400 });
    clean.logo = id;
  }
  if (clean.name === '' || (clean.phones && !clean.phones.length)) throw Object.assign(new Error('Business name and at least one phone are required.'), { status: 400 });
  await Setting.findByIdAndUpdate('business', { $set: clean }, { upsert: true });
  cache = null;
  return getBusiness();
}

export async function markBackup() {
  await Setting.findByIdAndUpdate('business', { $set: { lastBackupAt: new Date() } }, { upsert: true });
  cache = null;
}

// The logo as bytes for PDFs (JPEG or PNG), cached by id.
let logoCache = { id: null, data: null };
export async function getLogo() {
  const { logo } = await getBusiness();
  if (!logo) return null;
  if (logoCache.id === logo) return logoCache.data;
  const p = await Photo.findById(logo).lean();
  const data = p ? Buffer.from(p.data.buffer ?? p.data) : null;
  logoCache = { id: logo, data };
  return data;
}
