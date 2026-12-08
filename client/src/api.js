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
    location.href = '/login';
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
