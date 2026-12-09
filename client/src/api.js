// Small fetch wrapper. The token lives in localStorage for this device.
const KEY = 'acacia.session';

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}
export function setSession(s) {
  try {
    s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY);
  } catch {
    /* private mode: session lasts for this tab only */
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const s = getSession();
  const res = await fetch(`/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(s?.token ? { Authorization: `Bearer ${s.token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/auth/login') {
    setSession(null);
    location.href = '/admin/login';
  }
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { data, status: res.status });
  return data;
}

// Formatting helpers shared by pages.
const DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');
export const toDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (s, n) => {
  const d = parseDay(s);
  d.setDate(d.getDate() + n);
  return toDay(d);
};
export const today = () => toDay(new Date());
export const nice = (s) => {
  if (!s) return '';
  const d = parseDay(s);
  return `${DN[d.getDay()]} ${d.getDate()} ${MN[d.getMonth()]}`;
};
export const kes = (n) => `KES ${Math.round(n || 0).toLocaleString('en-KE')}`;

export const LABEL = {
  enquiry: 'Enquiry', quoted: 'Quoted', tentative: 'Tentative', confirmed: 'Confirmed', dispatched: 'Dispatched',
  setup: 'Set up', returned: 'Returned', closed: 'Closed', lost: 'Lost', released: 'Released'
};
export const NEXT = {
  enquiry: ['quoted', 'Mark quoted'], quoted: ['tentative', 'Client accepted (hold 3 days)'], tentative: ['confirmed', 'Confirm booking'],
  confirmed: ['dispatched', 'Mark dispatched'], dispatched: ['setup', 'Mark set up'], setup: ['returned', 'Mark returned'], returned: ['closed', 'Close job']
};

/** Fetch a file (e.g. a PDF) with the staff session. */
export async function apiBlob(path) {
  const s = getSession();
  const res = await fetch(`/api${path}`, { headers: s?.token ? { Authorization: `Bearer ${s.token}` } : {} });
  if (!res.ok) throw new Error('Could not make the document.');
  return res.blob();
}

/** 0712 345 678 -> 254712345678 for WhatsApp links. */
export function waNumber(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('254')) return d;
  if (d.startsWith('0')) return '254' + d.slice(1);
  if (d.length === 9) return '254' + d;
  return d;
}

export const DOC_LABEL = { quote: 'Quotation', confirmation: 'Booking confirmation', receipt: 'Receipt' };

export function shareMessage(b, type, url) {
  const when = nice(b.from) + (b.to !== b.from ? ` to ${nice(b.to)}` : '');
  const lines = {
    quote: `here is your quotation ${b.number} for ${b.eventType || 'your event'} on ${when}.\nTotal: ${kes(b.money.total)}. Deposit to confirm (50%): ${kes(b.money.deposit)}.`,
    confirmation: `your booking ${b.number} for ${when} is confirmed.\nTotal: ${kes(b.money.total)}. Paid: ${kes(b.money.paid)}. Balance: ${kes(Math.max(0, b.money.balance))}.`,
    receipt: `thank you for your payment. Receipt for booking ${b.number}.\nPaid so far: ${kes(b.money.paid)}. Balance: ${kes(Math.max(0, b.money.balance))}.`
  };
  return `Asc ${b.client?.name || ''}, ${lines[type]}${type === 'quote' && url ? `\n\nView and accept online: ${url}` : ''}\n\nAcacia Tents & Events, Garissa · 0720 500 057 / 0726 268 492`;
}
