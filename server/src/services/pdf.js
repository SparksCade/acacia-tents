import PDFDocument from 'pdfkit';
import { BUSINESS as DEFAULTS } from '../config/business.js';
import { daysBetween, parseDay } from '../lib/dates.js';
import { lineTotal } from '../lib/pricing.js';

const GREEN = '#0f3f2e';
const LEAF = '#2f7d4f';
const INK = '#12201a';
const MUTE = '#5b6b63';
const LINE = '#dfe7e2';
const GOLD = '#f2b705';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const kes = (n) => `KES ${Math.round(n || 0).toLocaleString('en-KE')}`;
const nice = (s) => { const d = parseDay(s); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
const stamp = (d = new Date()) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

export const DOC_TYPES = {
  quote: 'Quotation',
  confirmation: 'Booking confirmation',
  receipt: 'Receipt'
};

/**
 * Streams a branded A4 PDF for a booking.
 * b: booking with client populated; money: summary(); payments: [{ amount, method, reference, receivedOn }]
 */
export function bookingPdf(res, { b, money, payments = [], type = 'quote', quoteUrl, biz = DEFAULTS, logo = null }) {
  const BUSINESS = biz;
  const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `${DOC_TYPES[type]} ${b.number}`, Author: BUSINESS.name } });
  doc.pipe(res);
  const W = doc.page.width - 96;
  const L = 48;

  // Header band: logo (uploaded, on a white tile) or the drawn acacia mark, then name and contacts
  doc.rect(0, 0, doc.page.width, 104).fill(GREEN);
  doc.rect(0, 104, doc.page.width, 3).fill(GOLD);
  const TX = L + 76;
  if (logo) {
    doc.roundedRect(L, 20, 64, 64, 10).fill('#ffffff');
    try { doc.image(logo, L + 6, 26, { fit: [52, 52], align: 'center', valign: 'center' }); } catch { /* unreadable image: leave the tile */ }
  } else {
    drawMark(doc, L, 22, 60);
  }
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(19).text(BUSINESS.name, TX, 28, { width: W * 0.72 - 76, lineBreak: false, ellipsis: true });
  doc.font('Helvetica').fontSize(9.5).fillColor('#cfe3d7').text(BUSINESS.location, TX, 54, { width: W * 0.72 - 76 });
  doc.text(BUSINESS.phones.join(' / '), TX, 67, { width: W * 0.72 - 76 });
  doc.fillColor(GOLD).text(BUSINESS.tagline || '', TX, 80, { width: W * 0.72 - 76 });
  doc.font('Helvetica-Bold').fontSize(13).fillColor('#ffffff').text(DOC_TYPES[type].toUpperCase(), L, 34, { width: W, align: 'right' });
  doc.font('Helvetica').fontSize(10).fillColor('#cfe3d7').text(`${b.number}  ·  ${stamp()}`, L, 54, { width: W, align: 'right' });

  // Client and event
  let y = 128;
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
  y = Math.max(y1, y2) + 16;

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
    const h = Math.max(doc.heightOfString(l.name, { width: cols[0].w - 12 }), 12);
    doc.text(l.name, cols[0].x + 6, y, { width: cols[0].w - 12 });
    doc.text(String(l.qty), cols[1].x + 6, y, { width: cols[1].w - 12, align: 'right' });
    doc.text(unit, cols[2].x + 6, y, { width: cols[2].w - 12, align: 'right' });
    doc.text(kes(amount), cols[3].x + 6, y, { width: cols[3].w - 12, align: 'right' });
    y += h + 8;
    doc.moveTo(L, y - 4).lineTo(L + W, y - 4).strokeColor(LINE).lineWidth(0.6).stroke();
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
  if (y > doc.page.height - 190) { doc.addPage(); y = 48; }
  y += 14;
  const payText = `${BUSINESS.mpesa}  Use ${b.number} as the reference.`;
  doc.font('Helvetica').fontSize(10);
  const payH = doc.heightOfString(payText, { width: W - 102 });
  const boxH = 20 + payH + (quoteUrl ? 20 : 0);
  doc.roundedRect(L, y, W, boxH, 6).fill('#f2f7f3');
  doc.font('Helvetica-Bold').fontSize(10).fillColor(INK).text('How to pay', L + 12, y + 10);
  doc.font('Helvetica').fontSize(10).fillColor(INK).text(payText, L + 90, y + 10, { width: W - 102 });
  if (quoteUrl) doc.fillColor(LEAF).text(`View and accept online: ${quoteUrl}`, L + 12, y + 14 + payH, { width: W - 24, link: quoteUrl, underline: true });
  y += boxH + 16;

  doc.font('Helvetica-Bold').fontSize(9).fillColor(MUTE).text('TERMS', L, y);
  doc.font('Helvetica').fontSize(9).fillColor(MUTE);
  y = doc.y + 3;
  BUSINESS.terms.forEach((t, i) => { doc.text(`${i + 1}. ${t}`, L, y, { width: W }); y = doc.y + 2; });

  doc.page.margins.bottom = 0; // footer sits in the margin without forcing a new page
  doc.fontSize(8.5).fillColor(MUTE).text(`${BUSINESS.name}  ·  ${BUSINESS.phones.join(' / ')}  ·  Thank you for your business.`, L, doc.page.height - 40, { width: W, align: 'center', lineBreak: false });
  doc.end();
}

/** The acacia mark: flat-topped canopy, trunk and ground line, in gold. Matches the website logo. */
function drawMark(doc, x, y, size) {
  const k = size / 32;
  doc.save().translate(x, y).scale(k);
  doc.path('M3 13 C7 9 13 8 16 8 S25 9 29 13 C25 14 21 14 16 14 S7 14 3 13 Z').fill(GOLD);
  doc.moveTo(16, 14).lineTo(16, 26).lineWidth(2.2).lineCap('round').stroke(GOLD);
  doc.moveTo(8, 28).lineTo(24, 28).lineWidth(2).lineCap('round').stroke('#cfe3d7');
  doc.restore();
}
