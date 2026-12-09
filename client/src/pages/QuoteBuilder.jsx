import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, addDays, kes, nice, today } from '../api.js';
import { LOOKS } from '../looks.js';

const SOURCES = ['TikTok', 'Call', 'WhatsApp', 'Walk-in', 'Referral', 'Facebook'];
const TYPES = ['Wedding (aroos)', 'Nikah', 'Soodonis', 'Corporate / workshop', 'Project launch', 'Party', 'Funeral', 'Community meeting'];

export default function QuoteBuilder() {
  const nav = useNavigate();
  const { id } = useParams(); // present when editing an existing booking
  const [orig, setOrig] = useState(null);
  const [items, setItems] = useState([]);
  const [packs, setPacks] = useState([]);
  const [f, setF] = useState({ name: '', phone: '', source: 'TikTok', eventType: TYPES[0], venue: '', from: addDays(today(), 10), to: addDays(today(), 10), guests: 200, transportKm: 0, discountPct: 0, look: '' });
  const [lines, setLines] = useState([]);
  const [check, setCheck] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api('/items').then(setItems);
    api('/packages').then(setPacks);
  }, []);
  useEffect(() => {
    if (!id) return;
    api(`/bookings/${id}`).then((b) => {
      setOrig(b);
      setF({ name: b.client.name, phone: b.client.phone, source: b.source, eventType: b.eventType || TYPES[0], venue: b.venue || '', from: b.from, to: b.to, guests: b.guests || 0, transportKm: b.transportKm || 0, discountPct: b.discountPct || 0, look: b.look || '' });
      setLines(b.lines.map((l) => ({ item: String(l.item), qty: l.qty })));
    }).catch((e) => setErr(e.message));
  }, [id]);
  const byId = useMemo(() => Object.fromEntries(items.map((i) => [i._id, i])), [items]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'number' ? Math.max(0, +e.target.value || 0) : e.target.value }));

  // Re-check totals and stock with the server whenever the quote changes (debounced).
  useEffect(() => {
    if (!lines.length) return setCheck(null);
    const t = setTimeout(() => {
      api('/bookings/check', { method: 'POST', body: { ...f, _id: id, to: f.to < f.from ? f.from : f.to, lines } })
        .then(setCheck)
        .catch((e) => setErr(e.message));
    }, 300);
    return () => clearTimeout(t);
  }, [f, lines]);

  const usePack = (p) => setLines(p.items.filter((x) => x.item).map((x) => ({ item: x.item._id, qty: x.perGuest ? f.guests * x.qty : x.qty })));
  const addItem = (id) => id && setLines((ls) => (ls.some((l) => l.item === id) ? ls : [...ls, { item: id, qty: byId[id]?.perGuest ? f.guests : 1 }]));
  const clash = Object.fromEntries((check?.conflicts || []).map((c) => [c.item, c.free]));
  const t = check?.totals;

  const wa = t && `Asc ${f.name || 'there'}, thank you for choosing Acacia Tents & Events.\n\n${f.eventType}, ${nice(f.from)}${f.to !== f.from ? ' to ' + nice(f.to) : ''}\nVenue: ${f.venue || '-'} · ${f.guests} guests\n\n${lines.map((l) => `• ${l.qty} x ${byId[l.item]?.name}`).join('\n')}\n\nTotal: ${kes(t.total)}\nDeposit to confirm (50%): ${kes(t.deposit)}\nPay by M-Pesa. Items are held for 3 days.\n\nAcacia Tents & Events, Garissa · 0720 500 057 / 0726 268 492`;

  async function save(hold) {
    setErr('');
    if (!f.name.trim() || !f.phone.trim()) return setErr('Add the client name and phone first.');
    try {
      if (id) {
        if (f.name !== orig.client.name || f.phone !== orig.client.phone)
          await api(`/clients/${orig.client._id}`, { method: 'PATCH', body: { name: f.name, phone: f.phone } });
        await api(`/bookings/${id}`, { method: 'PATCH', body: { ...f, lines } });
        if (hold && orig.status === 'quoted') await api(`/bookings/${id}/status`, { method: 'POST', body: { to: 'tentative' } });
        return nav(`/admin/bookings/${id}`);
      }
      const b = await api('/bookings', { method: 'POST', body: { ...f, client: { name: f.name, phone: f.phone }, lines } });
      if (hold) await api(`/bookings/${b._id}/status`, { method: 'POST', body: { to: 'tentative' } });
      nav(`/admin/bookings/${b._id}`);
    } catch (e) {
      setErr(e.message);
    }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(wa); } catch { setErr('Copy blocked. Select the text instead.'); }
  }

  const field = (id, label, input) => <div><label htmlFor={id}>{label}</label>{input}</div>;
  return (
    <>
      <div className="head"><h2>{id ? `Edit ${orig?.number || 'quote'}` : 'New quote'}</h2><span className="mute">{id && orig ? `Status: ${orig.status} · ` : ''}Availability is checked as you type</span></div>
      <div className="row g2" style={{ marginTop: 14 }}>
        <section className="card">
          <h3>Client and event</h3>
          <div className="form">
            {field('q-name', 'Client name', <input id="q-name" value={f.name} onChange={set('name')} />)}
            {field('q-phone', 'Phone', <input id="q-phone" inputMode="tel" value={f.phone} onChange={set('phone')} />)}
            {field('q-src', 'Came via', <select id="q-src" value={f.source} onChange={set('source')}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select>)}
            {field('q-type', 'Event', <select id="q-type" value={f.eventType} onChange={set('eventType')}>{TYPES.map((s) => <option key={s}>{s}</option>)}</select>)}
            {field('q-from', 'From', <input id="q-from" type="date" value={f.from} onChange={(e) => e.target.value && setF((x) => ({ ...x, from: e.target.value, to: x.to < e.target.value ? e.target.value : x.to }))} />)}
            {field('q-to', 'To', <input id="q-to" type="date" min={f.from} value={f.to} onChange={set('to')} />)}
            {field('q-venue', 'Venue', <input id="q-venue" value={f.venue} onChange={set('venue')} />)}
            {field('q-guests', 'Guests', <input id="q-guests" type="number" value={f.guests} onChange={set('guests')} />)}
            {field('q-look', 'Décor look', <select id="q-look" value={f.look} onChange={set('look')}><option value="">None / custom</option>{LOOKS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>)}
            {field('q-km', 'Km outside town', <input id="q-km" type="number" value={f.transportKm} onChange={set('transportKm')} />)}
            {field('q-disc', 'Discount %', <input id="q-disc" type="number" max="50" value={f.discountPct} onChange={set('discountPct')} />)}
          </div>
          <h3 style={{ marginTop: 16 }}>Start from a package</h3>
          <div className="chips">{packs.map((p) => <button key={p._id} className="btn sm" onClick={() => usePack(p)}>{p.name}</button>)}</div>
          {wa && <><h3 style={{ marginTop: 12 }}>Message for WhatsApp</h3><div className="wa">{wa}</div><div className="chips"><button className="btn" onClick={copy}>Copy message</button></div></>}
        </section>
        <section className="card">
          <h3>Items</h3>
          <div className="scroll"><table><thead><tr><th>Item</th><th className="n">Qty</th><th className="n">Free</th><th></th></tr></thead><tbody>
            {lines.map((l, i) => {
              const it = byId[l.item];
              const short = l.item in clash;
              return (
                <tr key={l.item}>
                  <td>{it?.name}<div className="mute">{kes(it?.price)} per {it?.unit}</div></td>
                  <td className="n"><input type="number" min="0" aria-label={`Quantity of ${it?.name}`} style={{ width: '6em', textAlign: 'right' }} value={l.qty}
                    onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, qty: Math.max(0, +e.target.value || 0) } : x)))} /></td>
                  <td className={`n ${short ? 'no' : 'ok'}`}>{it?.perGuest ? '-' : short ? clash[l.item] : 'OK'}</td>
                  <td><button className="btn sm" aria-label="Remove" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>✕</button></td>
                </tr>
              );
            })}
          </tbody></table></div>
          <div className="form" style={{ marginTop: 10 }}>
            <div><label htmlFor="q-add">Add item</label>
              <select id="q-add" value="" onChange={(e) => addItem(e.target.value)}>
                <option value="">Choose…</option>
                {[...new Set(items.map((i) => i.category))].map((c) => <optgroup key={c} label={c}>{items.filter((i) => i.category === c).map((i) => <option key={i._id} value={i._id}>{i.name}</option>)}</optgroup>)}
              </select></div>
          </div>
          {check?.conflicts?.length > 0 && <div className="warnbox">Not enough stock on these dates: {check.conflicts.map((c) => c.name).join(', ')}.</div>}
          {t && (
            <div className="tot">
              <span>Items</span><span className="n">{kes(t.items)}</span>
              {t.transport > 0 && <><span>Transport</span><span className="n">{kes(t.transport)}</span></>}
              {t.discount > 0 && <><span>Discount {f.discountPct}%{f.discountPct > 10 ? ' · needs owner' : ''}</span><span className="n">- {kes(t.discount)}</span></>}
              <span className="big">Total</span><span className="big n">{kes(t.total)}</span>
              <span>Deposit to confirm, 50%</span><span className="n">{kes(t.deposit)}</span>
            </div>
          )}
          <div className="chips" style={{ marginTop: 14 }}>
            <button className="btn" onClick={() => save(false)} disabled={!lines.length}>{id ? 'Save changes' : 'Save as quote'}</button>
            {(!id || orig?.status === 'quoted') && <button className="btn pri" onClick={() => save(true)} disabled={!lines.length || check?.conflicts?.length > 0}>{id ? 'Save and hold items' : 'Client accepted, hold items'}</button>}
            {id && <button className="btn" onClick={() => nav(`/admin/bookings/${id}`)}>Cancel</button>}
          </div>
          {err && <p className="err">{err}</p>}
        </section>
      </div>
    </>
  );
}
