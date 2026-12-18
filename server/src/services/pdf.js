import PDFDocument from 'pdfkit';
import { BUSINESS as DEFAULTS } from '../config/business.js';
import { daysBetween, parseDay } from '../lib/dates.js';
import { lineTotal } from '../lib/pricing.js';
import { LOOKS, lookPhotos } from '../config/looks.js';

const GREEN = '#0f3f2e';
const LEAF = '#2f7d4f';
const INK = '#12201a';
const MUTE = '#5b6b63';
const LINE = '#dfe7e2';
const GOLD = '#f2b705';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Built-in PDF fonts lack some characters: write them out.
const clean = (t) => String(t ?? '').replace(/(\d)\s*m²/g, '$1 sq m').replace(/²/g, '2').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"');
const kes = (n) => `KES ${Math.round(n || 0).toLocaleString('en-KE')}`;
const nice = (s) => { const d = parseDay(s); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
const stamp = (d = new Date()) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

export const DOC_TYPES = {
  quote: 'Quotation',
  confirmation: 'Booking confirmation',
  receipt: 'Receipt',
  jobsheet: 'Job sheet'
};

/**
 * Streams a branded A4 PDF for a booking.
 * b: booking with client populated; money: summary(); payments: [{ amount, method, reference, receivedOn }]
 */
export function bookingPdf(res, { b, money, payments = [], type = 'quote', quoteUrl, pageUrl, qr = null, biz = DEFAULTS, logo = null }) {
  const BUSINESS = biz;
  const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `${DOC_TYPES[type]} ${b.number}`, Author: BUSINESS.name } });
  doc.pipe(res);
  const W = doc.page.width - 96;
  const L = 48;

  header(doc, { title: DOC_TYPES[type], number: b.number, biz: BUSINESS, logo, L, W });

  // Client and event
  let y = 122;
  const col = W / 2 - 8;
  const box = (x, title, lines) => {
    doc.font('Helvetica-Bold').fontSize(9).fillColor(MUTE).text(title.toUpperCase(), x, y);
    doc.font('Helvetica').fontSize(11).fillColor(INK);
    let yy = y + 14;
    for (const l of lines.filter(Boolean)) { doc.text(l, x, yy, { width: col }); yy = doc.y + 2; }
    return yy;
  };
  const days = daysBetween(b.from, b.to);
  const y1 = box(L, 'Client', [b.client?.name, b.client?.phone, b.client?.organisation, b.lpoNumber && `LPO: ${b.lpoNumber}`]);
  const y2 = box(L + col + 16, 'Event', [
    b.eventType,
    b.to !== b.from ? `${nice(b.from)} to ${nice(b.to)} (${days} days)` : nice(b.from),
    b.venue,
    b.guests ? `${b.guests} guests` : null
  ]);
  y = Math.max(y1, y2) + 12;
  if (type !== 'receipt') y = lookBlock(doc, b.look, L, y, W);

  // Items table
  const cols = [
    { k: 'Item', x: L, w: W * 0.46, a: 'left' },
    { k: 'Qty', x: L + W * 0.46, w: W * 0.1, a: 'right' },
    { k: 'Unit price', x: L + W * 0.56, w: W * 0.2, a: 'right' },
    { k: 'Amount', x: L + W * 0.76, w: W * 0.24, a: 'right' }
  ];
  const head = () => {
    doc.rect(L, y, W, 22).fill('#f2f7f3');
    doc.font('Helvetica-Bold').fontSize(9).fillColor(MUTE);
    for (const c of cols) doc.text(c.k.toUpperCase(), c.x + 6, y + 7, { width: c.w - 12, align: c.a });
    y += 26;
  };
  head();
  doc.font('Helvetica').fontSize(10.5).fillColor(INK);
  for (const l of b.lines) {
    if (y > doc.page.height - 200) { doc.addPage(); y = 48; head(); doc.font('Helvetica').fontSize(10.5).fillColor(INK); }
    const amount = lineTotal(l, l.qty, b.from, b.to);
    const unit = l.perGuest ? `${kes(l.price)} / guest` : kes(l.price);
    const h = Math.max(doc.heightOfString(clean(l.name), { width: cols[0].w - 12 }), 12);
    doc.text(clean(l.name), cols[0].x + 6, y, { width: cols[0].w - 12 });
    doc.text(String(l.qty), cols[1].x + 6, y, { width: cols[1].w - 12, align: 'right' });
    doc.text(unit, cols[2].x + 6, y, { width: cols[2].w - 12, align: 'right' });
    doc.text(kes(amount), cols[3].x + 6, y, { width: cols[3].w - 12, align: 'right' });
    y += h + 6;
    doc.moveTo(L, y - 3).lineTo(L + W, y - 4).strokeColor(LINE).lineWidth(0.6).stroke();
  }
  if (days > 1) {
    doc.font('Helvetica').fontSize(9).fillColor(MUTE).text(`Equipment for ${days} days: the first day at full rate, each extra day at half rate. Catering is per guest.`, L, y, { width: W });
    y = doc.y + 6;
  }

  // Totals
  y += 6;
  const row = (label, value, bold = false, color = INK) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 13 : 10.5).fillColor(color);
    doc.text(label, L + W * 0.3, y, { width: W * 0.45, align: 'right' });
    doc.text(value, L + W * 0.76, y, { width: W * 0.24 - 6, align: 'right' });
    y = doc.y + 5;
  };
  row('Items', kes(money.items));
  if (money.transport) row('Transport', kes(money.transport));
  if (money.discount) row(`Discount (${b.discountPct}%)`, `- ${kes(money.discount)}`);
  if (money.damage) row('Damaged / missing items', kes(money.damage));
  row('Total', kes(money.total), true);
  if (type === 'quote') row('Deposit to confirm (50%)', kes(money.deposit), true, LEAF);
  else {
    row('Paid', kes(money.paid));
    row('Balance', kes(Math.max(0, money.balance)), true, money.balance > 0 ? '#c8402c' : LEAF);
  }

  if (type === 'receipt' && money.total > 0 && money.balance <= 0) stampMark(doc, 'PAID IN FULL', L + 10, y - 58, LEAF);
  else if (type === 'confirmation' && money.paid >= money.deposit) stampMark(doc, money.balance <= 0 ? 'PAID IN FULL' : 'DEPOSIT RECEIVED', L + 10, y - 58, LEAF);

  // Payments
  if (type !== 'quote' && payments.length) {
    y += 10;
    doc.font('Helvetica-Bold').fontSize(9).fillColor(MUTE).text('PAYMENTS RECEIVED', L, y);
    y = doc.y + 4;
    doc.font('Helvetica').fontSize(10).fillColor(INK);
    for (const p of payments) {
      doc.text(`${nice(p.receivedOn)}   ${p.method}${p.reference ? ` ${p.reference}` : ''}`, L, y, { width: W * 0.7 });
      doc.text(kes(p.amount), L + W * 0.7, y, { width: W * 0.3 - 6, align: 'right' });
      y = doc.y + 3;
    }
  }

  // How to pay, link, terms
  if (y > doc.page.height - 150) { doc.addPage(); y = 48; }
  y += 12;
  const link = quoteUrl || pageUrl;
  const QR = qr ? 78 : 0;
  const textW = W - 102 - (QR ? QR + 14 : 0);
  const payText = `${BUSINESS.mpesa}  Use ${b.number} as the reference.`;
  doc.font('Helvetica').fontSize(10);
  const payH = doc.heightOfString(payText, { width: textW });
  const linkLabel = type === 'quote' ? 'View and accept online:' : 'View your booking online:';
  const linkH = link ? doc.heightOfString(`${linkLabel} ${link}`, { width: W - 24 - (QR ? QR + 14 : 0) }) + 6 : 0;
  const boxH = Math.max(20 + payH + linkH, QR ? QR + 24 : 0);
  doc.roundedRect(L, y, W, boxH, 6).fill('#f2f7f3');
  doc.font('Helvetica-Bold').fontSize(10).fillColor(INK).text('How to pay', L + 12, y + 10);
  doc.font('Helvetica').fontSize(10).fillColor(INK).text(payText, L + 90, y + 10, { width: textW });
  if (link) doc.fillColor(LEAF).text(`${linkLabel} ${link}`, L + 12, y + 16 + payH, { width: W - 24 - (QR ? QR + 14 : 0), link, underline: true });
  if (qr) {
    const qx = L + W - QR - 10;
    doc.image(qr, qx, y + 8, { width: QR, height: QR });
    doc.font('Helvetica').fontSize(7.5).fillColor(MUTE).text(type === 'quote' ? 'Scan to accept' : 'Scan to view', qx, y + QR + 9, { width: QR, align: 'center' });
  }
  y += boxH + 16;

  doc.font('Helvetica-Bold').fontSize(9).fillColor(MUTE).text('TERMS', L, y);
  doc.font('Helvetica').fontSize(8.5).fillColor(MUTE);
  y = doc.y + 3;
  BUSINESS.terms.forEach((t, i) => { doc.text(`${i + 1}. ${clean(t)}`, L, y, { width: W }); y = doc.y + 1.5; });

  doc.page.margins.bottom = 0; // footer sits in the margin without forcing a new page
  doc.fontSize(8.5).fillColor(MUTE).text(`${BUSINESS.name}  ·  ${BUSINESS.phones.join(' / ')}  ·  Thank you for your business.`, L, doc.page.height - 40, { width: W, align: 'center', lineBreak: false });
  doc.end();
}

/** The Acacia Tents & Events logo (acacia tree over two pagoda tents), drawn as vectors. Same shapes as brand/acacia-logo-mark.svg. */
function drawMark(doc, x, y, size) {
  const WHITE = '#ffffff';
  const SHADE = '#e6e0d0';
  doc.save().translate(x, y).scale(size / 64);
  doc.path('M5.5 18.6c3.4-3.3 10.2-5 16.8-5.2 3-2.3 7.7-3.4 12-3.2 4.9.2 8.6 1.7 10.2 3.7 5.1.4 9.4 1.9 11 4-3.1 1.5-10.2 2.3-18.3 2.3-4.7.2-9.6.2-14.3 0-7.7-.3-13.9-.8-17.4-1.6z').fill(GOLD);
  doc.path('M30.2 20.3c.5 2.7.5 8 .2 20h3.4c-.6-12-.5-17.3.2-19.7 1.9-.4 3.7-1 5.2-1.8l-1-.5c-1.4.5-3 .9-4.6 1.2z').fill(GOLD);
  doc.path('M30.7 23.5c-1.9-.7-3.9-1.8-5.4-3h1.6c1.2.9 2.7 1.7 4.1 2.2z').fill(GOLD);
  doc.path('M22 31c1 3.4 3.8 7.6 8 9.8H14c4.2-2.2 7-6.4 8-9.8z').fill(WHITE);
  doc.path('M42 28.6c1.2 3.8 4.4 8.6 9.2 11.6H32.8c4.8-3 8-7.8 9.2-11.6z').fill(WHITE);
  doc.path('M42 28.6c1.2 3.8 4.4 8.6 9.2 11.6H42z').fill(SHADE);
  doc.path('M22 31c1 3.4 3.8 7.6 8 9.8h-8z').fill(SHADE);
  doc.circle(22, 30.4, 0.9).fill(GOLD);
  doc.circle(42, 28, 0.9).fill(GOLD);
  doc.rect(15, 40, 35, 14).fill(WHITE);
  // gold scalloped valance
  let v = 'M15 41.2';
  for (let i = 0; i < 12; i++) v += ` q1.46 2.2 2.92 0`;
  doc.path(v).lineWidth(1.1).lineJoin('round').stroke(GOLD);
  doc.path('M28.6 54v-9.4h7.6V54z').fill(GREEN);
  doc.path('M28.6 42.2c.4 3.4 1.4 6 2.6 7.6-1.3.6-2.2 2.4-2.6 4.2zM36.2 42.2c-.4 3.4-1.4 6-2.6 7.6 1.3.6 2.2 2.4 2.6 4.2z').fill(GOLD);
  doc.moveTo(8, 55.4).lineTo(56, 55.4).lineWidth(1.8).lineCap('round').stroke('#5c9e79');
  doc.restore();
}

/** Green band with logo, business details, document title and number. */
function header(doc, { title, number, biz, logo, L, W }) {
  doc.rect(0, 0, doc.page.width, 104).fill(GREEN);
  doc.rect(0, 104, doc.page.width, 3).fill(GOLD);
  const TX = L + 76;
  if (logo) {
    doc.roundedRect(L, 20, 64, 64, 10).fill('#ffffff');
    try { doc.image(logo, L + 6, 26, { fit: [52, 52], align: 'center', valign: 'center' }); } catch { /* unreadable image: leave the tile */ }
  } else {
    drawMark(doc, L - 2, 18, 68);
  }
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(19).text(biz.name, TX, 28, { width: W * 0.72 - 76, lineBreak: false, ellipsis: true });
  doc.font('Helvetica').fontSize(9.5).fillColor('#cfe3d7').text(biz.location, TX, 54, { width: W * 0.72 - 76 });
  doc.text(biz.phones.join(' / '), TX, 67, { width: W * 0.72 - 76 });
  doc.fillColor(GOLD).text(biz.tagline || '', TX, 80, { width: W * 0.72 - 76 });
  doc.font('Helvetica-Bold').fontSize(13).fillColor('#ffffff').text(title.toUpperCase(), L, 34, { width: W, align: 'right' });
  doc.font('Helvetica').fontSize(10).fillColor('#cfe3d7').text(`${number}  ·  ${stamp()}`, L, 54, { width: W, align: 'right' });
}

/** "Your look" strip: name + up to 3 reference photos. Returns the new y. */
function lookBlock(doc, lookId, L, y, W, label = 'YOUR LOOK', H = 78) {
  const look = LOOKS[lookId];
  const pics = look ? lookPhotos(lookId, 3) : [];
  if (!look || !pics.length) return y;
  doc.font('Helvetica-Bold').fontSize(9).fillColor(MUTE).text(label, L, y);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(INK).text(look.name, L, y + 13);
  doc.font('Helvetica').fontSize(9).fillColor(MUTE).text('Reference photos from our past events. We build it in your colours and size.', L, y + 30, { width: W * 0.32 });
  const gap = 8;
  const pw = (W * 0.66 - gap * (pics.length - 1)) / pics.length;
  pics.forEach((img, i) => {
    const x = L + W * 0.34 + i * (pw + gap);
    doc.save().roundedRect(x, y, pw, H, 6).clip();
    try { doc.image(img, x, y, { cover: [pw, H], align: 'center', valign: 'center' }); } catch { doc.rect(x, y, pw, H).fill('#f2f7f3'); }
    doc.restore();
  });
  return y + H + 12;
}

/** Rubber-stamp style label, rotated, in a rounded border. */
function stampMark(doc, text, x, y, color) {
  doc.save();
  doc.rotate(-12, { origin: [x + 70, y + 20] });
  doc.font('Helvetica-Bold').fontSize(15);
  const w = doc.widthOfString(text) + 24;
  doc.roundedRect(x, y, w, 34, 6).lineWidth(2.2).strokeOpacity(0.85).stroke(color);
  doc.fillColor(color).fillOpacity(0.85).text(text, x + 12, y + 10, { lineBreak: false });
  doc.restore();
  doc.fillOpacity(1).strokeOpacity(1);
}

/**
 * Crew job sheet (staff only): where, when, who, the look, an item checklist, and
 * handover / return signatures. Times are left blank to fill by hand.
 */
export function jobSheetPdf(res, { b, biz = DEFAULTS, logo = null, crew = [] }) {
  const doc = new PDFDocument({ size: 'A4', margin: 40, info: { Title: `Job sheet ${b.number}`, Author: biz.name } });
  doc.pipe(res);
  const L = 40;
  const W = doc.page.width - 80;
  header(doc, { title: 'Job sheet', number: b.number, biz, logo, L, W });

  let y = 122;
  const days = daysBetween(b.from, b.to);
  const field = (x, w, label, value) => {
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(MUTE).text(label.toUpperCase(), x, y);
    doc.font('Helvetica').fontSize(11).fillColor(INK).text(value || ' ', x, y + 12, { width: w });
    return doc.y;
  };
  const c = W / 3;
  let yy = Math.max(
    field(L, c - 10, 'Client', [b.client?.name, b.client?.phone].filter(Boolean).join('\n')),
    field(L + c, c - 10, 'Event', [b.eventType, b.to !== b.from ? `${nice(b.from)} to ${nice(b.to)} (${days} days)` : nice(b.from), b.guests ? `${b.guests} guests` : ''].filter(Boolean).join('\n')),
    field(L + 2 * c, c, 'Venue', [b.venue, b.siteContact ? `Contact: ${b.siteContact}` : '', b.mapLink || ''].filter(Boolean).join('\n'))
  );
  y = yy + 12;
  // Times to fill in by hand
  const blanks = ['Load-out', 'Arrive', 'Setup done', 'Take-down'];
  const bw = W / blanks.length;
  blanks.forEach((t, i) => {
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(MUTE).text(t.toUpperCase(), L + i * bw, y);
    doc.moveTo(L + i * bw, y + 30).lineTo(L + (i + 1) * bw - 14, y + 30).lineWidth(0.7).stroke('#9aa9a1');
  });
  y += 42;
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor(MUTE).text('CREW', L, y);
  doc.font('Helvetica').fontSize(11).fillColor(INK).text(crew.length ? crew.map((p) => p.lead ? `${p.name} (lead)` : p.name).join(', ') : 'Not assigned yet: write names here', L, y + 12, { width: W });
  y = doc.y + 14;

  y = lookBlock(doc, b.look, L, y, W, 'LOOK TO BUILD');
  if (b.clientNotes || b.cateringNotes) {
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(MUTE).text('NOTES', L, y);
    doc.font('Helvetica').fontSize(10).fillColor(INK).text(clean([b.clientNotes, b.cateringNotes].filter(Boolean).join('  ')), L, y + 12, { width: W });
    y = doc.y + 12;
  }

  // Checklist
  const cols = [
    { k: 'Item', w: 0.40 }, { k: 'Qty', w: 0.08, a: 'right' }, { k: 'Loaded', w: 0.10, box: true },
    { k: 'Set up', w: 0.10, box: true }, { k: 'Back', w: 0.16, line: true }, { k: 'Damaged', w: 0.16, line: true }
  ];
  let cx = L;
  for (const col of cols) { col.x = cx; col.px = W * col.w; cx += col.px; }
  const head = () => {
    doc.rect(L, y, W, 22).fill(GREEN);
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#ffffff');
    for (const col of cols) doc.text(col.k.toUpperCase(), col.x + 6, y + 7, { width: col.px - 12, align: col.box || col.line ? 'center' : col.a || 'left' });
    y += 22;
  };
  head();
  const rows = b.lines.filter((l) => !l.perGuest);
  rows.forEach((l, i) => {
    if (y > doc.page.height - 170) { doc.addPage(); y = 40; head(); }
    const h = Math.max(22, doc.font('Helvetica').fontSize(10).heightOfString(clean(l.name), { width: cols[0].px - 12 }) + 10);
    if (i % 2) doc.rect(L, y, W, h).fill('#f6f9f7');
    doc.font('Helvetica').fontSize(10).fillColor(INK).text(clean(l.name), cols[0].x + 6, y + 6, { width: cols[0].px - 12 });
    doc.font('Helvetica-Bold').text(String(l.qty), cols[1].x + 6, y + 6, { width: cols[1].px - 12, align: 'right' });
    for (const col of cols) {
      if (col.box) doc.rect(col.x + col.px / 2 - 7, y + h / 2 - 7, 14, 14).lineWidth(1).stroke('#5b6b63');
      if (col.line) doc.moveTo(col.x + 10, y + h - 6).lineTo(col.x + col.px - 10, y + h - 6).lineWidth(0.6).stroke('#9aa9a1');
    }
    y += h;
  });
  doc.moveTo(L, y).lineTo(L + W, y).lineWidth(0.8).stroke(LINE);
  const meals = b.lines.filter((l) => l.perGuest);
  if (meals.length) {
    y += 8;
    doc.font('Helvetica').fontSize(9.5).fillColor(MUTE).text(`Catering: ${meals.map((l) => `${l.name} for ${l.qty}`).join(', ')}.`, L, y, { width: W });
    y = doc.y;
  }

  // Signatures
  if (y > doc.page.height - 175) { doc.addPage(); y = 40; }
  y += 16;
  const sig = (x, w, title, lines) => {
    doc.roundedRect(x, y, w, 128, 6).lineWidth(0.8).stroke(LINE);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(INK).text(title, x + 12, y + 10, { width: w - 24 });
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTE).text(lines, x + 12, y + 26, { width: w - 24 });
    ['Name', 'Signature', 'Date and time'].forEach((t, i) => {
      const ly = y + 62 + i * 22;
      doc.font('Helvetica').fontSize(8.5).fillColor(MUTE).text(t, x + 12, ly - 9);
      doc.moveTo(x + 88, ly).lineTo(x + w - 12, ly).lineWidth(0.6).stroke('#9aa9a1');
    });
  };
  const half = (W - 14) / 2;
  sig(L, half, 'Handover to client', 'Everything above was set up and received in good condition.');
  sig(L + half + 14, half, 'Return check', 'Items counted back. Anything damaged or missing is written in the table above.');
  y += 140;

  doc.page.margins.bottom = 0;
  doc.fontSize(8).fillColor(MUTE).text(`${biz.name} · ${biz.phones.join(' / ')} · Job sheet for crew use. Keep with the booking after the event.`, L, doc.page.height - 32, { width: W, align: 'center', lineBreak: false });
  doc.end();
}
