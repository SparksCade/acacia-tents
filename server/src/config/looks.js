import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Same looks as client/src/looks.js. Photos live in client/public/media (shipped with the repo).
const MEDIA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../client/public/media');
export const LOOKS = {
  'red-white': { name: 'Red & white aroos', photos: ['rw-stage.jpg', 'rw-entrance.jpg', 'rw-tables.jpg'] },
  'green-gold': { name: 'Green & gold', photos: ['gg-chandelier.jpg', 'gg-carpet.jpg', 'gg-flowers.jpg'] },
  'orange-white': { name: 'Orange & white', photos: ['or-entrance.jpg', 'or-tent.jpg'] },
  home: { name: 'Soodonis at home', photos: ['home-soodonis.jpg', 'home-drapes.jpg'] },
  hall: { name: 'Hall decoration', photos: ['hall-carpet.jpg'] },
  corporate: { name: 'Corporate & large events', photos: ['corp-chairs.jpg', 'corp-tents.jpg', 'corp-hall.jpg'] }
};

const cache = new Map();
/** Up to `n` photo files (as Buffers) for a look id; empty if the look or files are missing. */
export function lookPhotos(id, n = 3) {
  const look = LOOKS[id];
  if (!look) return [];
  return look.photos.slice(0, n).map((f) => {
    if (!cache.has(f)) { try { cache.set(f, fs.readFileSync(path.join(MEDIA, f))); } catch { cache.set(f, null); } }
    return cache.get(f);
  }).filter(Boolean);
}
