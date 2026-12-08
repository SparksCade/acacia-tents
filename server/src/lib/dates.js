// Event dates are stored as 'YYYY-MM-DD' strings (East Africa Time, date only).
// Strings sort and compare correctly, and avoid UTC shifts on date-only values.

const pad = (n) => String(n).padStart(2, '0');

export const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

export function toDay(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDay(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s, n) {
  const d = parseDay(s);
  d.setDate(d.getDate() + n);
  return toDay(d);
}

export function daysBetween(from, to) {
  return Math.round((parseDay(to) - parseDay(from)) / 864e5) + 1;
}

export function eachDay(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function today() {
  // Server should run with TZ=Africa/Nairobi so this is the local date.
  return toDay(new Date());
}
