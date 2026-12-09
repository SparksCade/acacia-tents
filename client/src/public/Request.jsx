import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DatePicker } from './Hire.jsx';
import { niceDay, Site, Stepper, useEventList, waLink } from './site.jsx';
import { lookById } from '../looks.js';

const TYPES = ['Wedding (aroos)', 'Nikah', 'Soodonis', 'Corporate / workshop', 'Project launch', 'Party', 'Funeral', 'Community meeting', 'Other'];

export default function Request() {
  const nav = useNavigate();
  const { list, set, setItem, togglePackage, setLook, clear, count } = useEventList();
  const look = lookById(list.look);
  const [f, setF] = useState({ name: '', phone: '', venue: '', notes: '', website: '' });
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const items = Object.entries(list.items);
  const packs = Object.entries(list.packages);

  async function send(e) {
    e.preventDefault();
    setErr('');
    if (!list.from) return setErr('Choose your event date at the top.');
    if (!items.length && !packs.length) return setErr(look ? 'Your look needs its package: choose it again on the home page, or add items.' : 'Add at least one item or package.');
    setSending(true);
    try {
      const r = await fetch('/api/public/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...f, eventType: list.eventType, from: list.from, to: list.to || list.from, guests: list.guests, look: list.look || undefined, lines: items.map(([item, v]) => ({ item, qty: v.qty })), packages: packs.map(([id]) => id) })
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Could not send. Please call or WhatsApp us.');
      const summary = { number: d.number, from: list.from, to: list.to || list.from, guests: list.guests, eventType: list.eventType, name: f.name };
      try { sessionStorage.setItem('acacia.sent', JSON.stringify(summary)); } catch { /* ignore */ }
      clear();
      nav(`/request/sent/${d.number}`);
    } catch (x) { setErr(x.message); } finally { setSending(false); }
  }

  return (
    <Site>
      <div className="pick"><div className="wrap"><DatePicker /></div></div>
      <section className="band" style={{ paddingTop: 24 }}>
        <div className="wrap split">
          <div>
            <h2>Your event list</h2>
            <p className="lead">Check quantities, then send. This is a request, not a payment: we confirm availability and send your quote.</p>
            {look && (
              <div className="chosenlook" style={{ marginBottom: 10 }}>
                <img src={look.poster} alt="" />
                <span style={{ flex: 1 }}><b>Look: {look.name}</b><br /><span className="mute">We will build this style, in your colours</span></span>
                <button className="ghost" onClick={() => setLook('')}>Remove</button>
              </div>
            )}
            <div className="list">
              {packs.map(([id, name]) => (
                <div className="li" key={id}><span><b>{name}</b><br /><span className="mute">Package, sized for {list.guests} guests</span></span><button className="ghost" onClick={() => togglePackage({ id, name })}>Remove</button></div>
              ))}
              {items.map(([id, v]) => (
                <div className="li" key={id}>
                  <span><b>{v.name}</b><br /><span className="mute">per {v.unit}</span></span>
                  <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Stepper value={v.qty} onChange={(q) => setItem({ id, ...v }, q)} label={v.unit + 's'} /><button className="ghost" onClick={() => setItem({ id, ...v }, 0)}>Remove</button></span>
                </div>
              ))}
              {!count && <p className="note">Your list is empty. <Link to="/hire">Choose tents, chairs, décor or a package.</Link></p>}
            </div>
            {count > 0 && <p style={{ marginTop: 14 }}><Link to="/hire">+ Add more</Link></p>}
          </div>

          <form onSubmit={send} className="card" style={{ padding: 20, borderRadius: 16 }}>
            <h3 style={{ font: '700 20px "Inter Tight",sans-serif', margin: '0 0 12px' }}>Your details</h3>
            <div className="form2">
              <div><label htmlFor="r-name">Your name</label><input id="r-name" required autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
              <div><label htmlFor="r-phone">Phone (WhatsApp)</label><input id="r-phone" required inputMode="tel" autoComplete="tel" placeholder="07xx xxx xxx" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
              <div><label htmlFor="r-type">Event</label><select id="r-type" value={list.eventType} onChange={(e) => set({ eventType: e.target.value })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
              <div><label htmlFor="r-venue">Venue or area</label><input id="r-venue" placeholder="e.g. Bulla Iftin, Garissa" value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} /></div>
            </div>
            <div style={{ marginTop: 14 }}><label htmlFor="r-notes">Anything else? (colours, timing, catering needs)</label><textarea id="r-notes" maxLength={600} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
            <div className="hp" aria-hidden="true"><label htmlFor="r-web">Website</label><input id="r-web" tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} /></div>
            {list.from && <p className="mute" style={{ margin: '12px 0 0' }}>{list.eventType} · {niceDay(list.from)}{list.to && list.to !== list.from ? ` to ${niceDay(list.to)}` : ''} · {list.guests} guests</p>}
            {err && <p className="err" role="alert">{err}</p>}
            <button className="cta" style={{ width: '100%', justifyContent: 'center', marginTop: 14 }} disabled={sending}>{sending ? 'Sending…' : 'Send request'}</button>
            <p className="mute" style={{ fontSize: 14, marginBottom: 0 }}>We only use your number to discuss this event.</p>
          </form>
        </div>
      </section>
    </Site>
  );
}

export function Sent() {
  const { number } = useParams();
  let s = null;
  try { s = JSON.parse(sessionStorage.getItem('acacia.sent')); } catch { /* ignore */ }
  const text = `Asc, I sent booking request ${number}${s ? ` for ${s.eventType} on ${niceDay(s.from)}` : ''}. My name is ${s?.name || ''}.`;
  return (
    <Site>
      <section className="band">
        <div className="wrap" style={{ maxWidth: 640 }}>
          <h2>Request sent. Your reference is {number}</h2>
          <p className="lead">Thank you{s?.name ? `, ${s.name}` : ''}. We will call or WhatsApp you with your quote. To speed things up, send us your reference on WhatsApp.</p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <a className="cta" href={waLink(text)} rel="noopener">Send on WhatsApp</a>
            <Link className="ghost" to="/">Back to home</Link>
          </div>
        </div>
      </section>
    </Site>
  );
}
