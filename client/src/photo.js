import { api } from './api.js';

/** Resize an image file in the browser (phones send 4000px photos) and upload it. Returns the photo record. */
export async function uploadPhoto(file, { caption = '', gallery = false, max = 1400, keepPng = false } = {}) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
    throw new Error('Choose a photo (JPEG, PNG or WebP). Screenshots from TikTok work too.');
  }
  const bmp = await loadImage(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  canvas.getContext('2d').drawImage(bmp, 0, 0, w, h);
  // Logos keep transparency as PNG; photos become JPEG.
  const png = keepPng && /png/i.test(file.type);
  let q = 0.82;
  let dataUrl = png ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', q);
  if (png && dataUrl.length > 1.1e6) dataUrl = canvas.toDataURL('image/jpeg', (q = 0.9));
  while (dataUrl.length > 1.1e6 && q > 0.5) dataUrl = canvas.toDataURL('image/jpeg', (q -= 0.1));
  return api('/photos', { method: 'POST', body: { dataUrl, width: w, height: h, caption, gallery } });
}

function loadImage(file) {
  if (window.createImageBitmap) return createImageBitmap(file).catch(() => viaImg(file));
  return viaImg(file);
}
function viaImg(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { resolve(img); URL.revokeObjectURL(url); };
    img.onerror = () => reject(new Error('This photo could not be opened. Try a JPEG.'));
    img.src = url;
  });
}

export const photoUrl = (id) => (id ? `/api/public/photos/${id}` : null);
