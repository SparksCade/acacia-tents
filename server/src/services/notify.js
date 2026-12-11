// Optional SMS alerts through Africa's Talking. Off unless AT_USERNAME, AT_API_KEY and ALERT_PHONES are set.
const toIntl = (p) => {
  const d = String(p).replace(/\D/g, '');
  if (d.startsWith('254')) return '+' + d;
  if (d.startsWith('0')) return '+254' + d.slice(1);
  return d.length === 9 ? '+254' + d : null;
};

export function smsConfigured() {
  return Boolean(process.env.AT_USERNAME && process.env.AT_API_KEY && process.env.ALERT_PHONES);
}

export async function sendSms(message) {
  if (!smsConfigured()) return { sent: false, reason: 'not configured' };
  const to = process.env.ALERT_PHONES.split(',').map(toIntl).filter(Boolean);
  if (!to.length) return { sent: false, reason: 'no valid ALERT_PHONES' };
  const sandbox = process.env.AT_USERNAME === 'sandbox';
  const body = new URLSearchParams({ username: process.env.AT_USERNAME, to: to.join(','), message: message.slice(0, 459) });
  if (process.env.AT_SENDER_ID) body.set('from', process.env.AT_SENDER_ID);
  try {
    const r = await fetch(`https://api.${sandbox ? 'sandbox.' : ''}africastalking.com/version1/messaging`, {
      method: 'POST',
      headers: { apiKey: process.env.AT_API_KEY, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(10_000)
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return { sent: true };
  } catch (e) {
    console.error('SMS alert failed:', e.message);
    return { sent: false, reason: e.message };
  }
}
