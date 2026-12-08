import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, kes, nice, LABEL, NEXT } from '../api.js';

const FILTERS = [['open', 'Open jobs'], ['', 'Everything'], ...Object.entries(LABEL)];

export default function Bookings() {
  const { id } = useParams();
  const [filter, setFilter] = useState('open');
  const [list, setList] = useState([]);
  const load = useCallback(() => api(`/bookings?status=${filter}`).then(setList), [filter]);
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <div className="head"><h2>Bookings</h2><Link className="btn pri" to="/quote">New quote</Link></div>
      <div className="head" style={{ marginTop: 12 }}>
        <span className="mute">{list.length} shown</span>
        <div style={{ width: 'min(100%,220px)' }}><label htmlFor="flt">Show</label>
          <select id="flt" value={filter} onChange={(e) => setFilter(e.target.value)}>{FILTERS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
      </div>
      <div className="scroll"><table><thead><tr><th>No.</th><th>Client</th><th>Event</th><th>Date</th><th>Status</th><th className="n">Total</th><th className="n">Balance</th></tr></thead><tbody>
        {list.map((b) => (
          <tr key={b._id}>
            <td><Link to={`/bookings/${b._id}`}>{b.number}</Link></td>
            <td>{b.client?.name}<div className="mute">{b.client?.phone}</div></td>
            <td>{b.eventType}</td>
            <td style={{ whiteSpace: 'nowrap' }}>{nice(b.from)}</td>
            <td><span className={`pill s-${b.status}`}>{LABEL[b.status]}</span></td>
            <td className="n">{kes(b.money.total)}</td>
            <td className="n">{kes(Math.max(0, b.money.balance))}</td>
          </tr>
        ))}
        {!list.length && <tr><td colSpan="7" className="mute">Nothing here.</td></tr>}
      </tbody></table></div>
      {id && <Detail id={id} onChange={load} />}
    </>
  );
}

function Detail({ id, onChange }) {
  const nav = useNavigate();
  const [b, setB] = useState(null);
  const [pay, setPay] = useState({ amount: '', method: 'M-Pesa', reference: '' });
  const [msg, setMsg] = useState('');
  const load = useCallback(() => api(`/bookings/${id}`).then((x) => { setB(x); setPay((p) => ({ ...p, amount: Math.max(0, ['quoted', 'tentative'].includes(x.status) ? x.money.deposit - x.money.paid : x.money.balance) })); }), [id]);
  useEffect(() => { load(); }, [load]);
  if (!b) return null;
  const close = () => nav('/bookings');
  const act = async (fn, ok) => {
    setMsg('');
    try { await fn(); setMsg(ok); await load(); onChange(); } catch (e) { setMsg(e.message); }
  };
  const move = (to) => act(() => api(`/bookings/${id}/status`, { method: 'POST', body: { to } }), `Now ${LABEL[to]}.`);
  const savePay = () => act(() => api('/payments', { method: 'POST', body: { booking: id, ...pay, amount: +pay.amount } }), 'Payment saved.');
  const line = (l, body) => act(() => api(`/bookings/${id}/lines/${l._id}`, { method: 'POST', body }), 'Saved.');
  const loadout = ['confirmed', 'dispatched', 'setup'].includes(b.status);
  const ret = ['setup', 'returned'].includes(b.status);
  const next = NEXT[b.status];

  return (
    <div className="ov on" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="panel" role="dialog" aria-label={`Booking ${b.number}`}>
        <div className="head">
          <div><h2 style={{ fontSize: 26 }}>{b.client.name}</h2>
            <div className="mute">{[b.number, b.eventType, nice(b.from) + (b.to !== b.from ? ` to ${nice(b.to)}` : ''), b.venue, b.guests && `${b.guests} guests`].filter(Boolean).join(' · ')}</div></div>
          <button className="btn" onClick={close}>Close</button>
        </div>
        <p><span className={`pill s-${b.status}`}>{LABEL[b.status]}</span> <span className="mute">· {b.client.phone} · via {b.source}{b.lpoNumber && ` · ${b.lpoNumber}`}{b.holdUntil && b.status === 'tentative' && ` · held until ${nice(b.holdUntil)}`}</span></p>
        {b.conflicts.length > 0 && <div className="warnbox">Stock clash: {b.conflicts.map((c) => c.name).join(', ')}</div>}
        <div className="scroll"><table><thead><tr><th>{loadout ? 'Loaded' : ''}</th><th>Item</th><th className="n">Qty</th>{ret && <th className="n">Damaged / missing</th>}</tr></thead><tbody>
          {b.lines.map((l) => (
            <tr key={l._id}>
              <td>{loadout && !l.perGuest && <input type="checkbox" aria-label="Loaded" style={{ width: 22, minHeight: 22 }} checked={l.loaded} onChange={(e) => line(l, { loaded: e.target.checked })} />}</td>
              <td>{l.name}</td><td className="n">{l.qty}</td>
              {ret && <td className="n">{!l.perGuest && <input type="number" min="0" max={l.qty} aria-label="Damaged" style={{ width: '5em', textAlign: 'right' }} defaultValue={l.damagedQty || 0} onBlur={(e) => line(l, { damagedQty: Math.max(0, +e.target.value || 0) })} />}</td>}
            </tr>
          ))}
        </tbody></table></div>
        <div className="tot">
          <span>Total</span><span className="n">{kes(b.money.total - b.money.damage)}</span>
          {b.money.damage > 0 && <><span>Damage charged</span><span className="n">{kes(b.money.damage)}</span></>}
          <span>Paid</span><span className="n">{kes(b.money.paid)}</span>
          <span className="big">Balance</span><span className="big n">{kes(Math.max(0, b.money.balance))}</span>
        </div>
        <h3 style={{ marginTop: 16 }}>Record a payment</h3>
        <div className="form">
          <div><label htmlFor="p-amt">Amount (KES)</label><input id="p-amt" type="number" min="1" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></div>
          <div><label htmlFor="p-m">Method</label><select id="p-m" value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>{['M-Pesa', 'Cash', 'Bank', 'Cheque'].map((m) => <option key={m}>{m}</option>)}</select></div>
          <div><label htmlFor="p-ref">M-Pesa code / ref</label><input id="p-ref" value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value.toUpperCase() })} /></div>
        </div>
        <div className="chips" style={{ marginTop: 12 }}>
          <button className="btn" onClick={savePay}>Save payment</button>
          {next && <button className="btn pri" onClick={() => move(next[0])}>{next[1]}</button>}
          {['enquiry', 'quoted'].includes(b.status) && <button className="btn" onClick={() => move('lost')}>Mark lost</button>}
          {b.status === 'tentative' && <button className="btn" onClick={() => move('released')}>Release items</button>}
        </div>
        {msg && <p className="mute">{msg}</p>}
      </div>
    </div>
  );
}
