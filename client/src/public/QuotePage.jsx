import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { niceDay, Site, useEventList, waLink } from './site.jsx';

const kes = (n) => `KES ${Math.round(n || 0).toLocaleString('en-KE')}`;

/** The client's private quote page: view, download PDF, accept. */
export default function QuotePage() {
  const { token } = useParams();
  useEventList(); // re-render when the business details load
  const [q, setQ] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => fetch(`/api/public/quotes/${encodeURIComponent(token)}`).then(async (r) => {
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'This quote link is not valid.');
    setQ(d);
  }).catch((e) => setErr(e.message)), [token]);
  useEffect(() => { load(); }, [load]);

  async function accept() {
    setBusy(true); setMsg('');
    try {
      const r = await fetch(`/api/public/quotes/${encodeURIComponent(token)}/accept`, { method: 'POST' });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Could not accept. Please call us.');
      setMsg(`Accepted. Everything is held for you until ${niceDay(d.holdUntil)}. Pay the deposit to confirm.`);
      load();
    } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  }

  if (err) return <Site><section className="band"><div className="wrap" style={{ maxWidth: 640 }}><h2>Quote not found</h2><p className="lead">{err}</p><a className="cta" href={waLink('Asc, my quote link is not opening.')}>WhatsApp us</a></div></section></Site>;
  if (!q) return <Site><section className="band"><div className="wrap"><p className="mute">Loading your quote…</p></div></section></Site>;

  const confirmed = ['confirmed', 'dispatched', 'setup', 'returned', 'closed'].includes(q.status);
  const held = q.status === 'tentative';
  const pdf = `/api/public/quotes/${encodeURIComponent(token)}/pdf`;

  return (
    <Site>
      <section className="band" style={{ paddingTop: 32 }}>
        <div className="wrap split">
          <div>
            <p className="mute" style={{ margin: 0 }}>{confirmed ? 'Booking' : 'Quotation'} {q.number}</p>
            <h2>{q.client.name}, {confirmed ? 'your booking is confirmed' : held ? 'your items are held' : 'here is your quote'}</h2>
            <p className="lead">{q.eventType} · {niceDay(q.from)}{q.to !== q.from ? ` to ${niceDay(q.to)}` : ''}{q.venue ? ` · ${q.venue}` : ''}{q.guests ? ` · ${q.guests} guests` : ''}</p>
            <div className="scroll"><table>
              <thead><tr><th>Item</th><th className="n">Qty</th><th className="n">Amount</th></tr></thead>
              <tbody>{q.lines.map((l, i) => <tr key={i}><td>{l.name}</td><td className="n">{l.qty}</td><td className="n">{kes(l.amount)}</td></tr>)}</tbody>
            </table></div>
          </div>
          <aside className="card" style={{ padding: 20, borderRadius: 16 }}>
            <div className="tot" style={{ marginTop: 0 }}>
              <span>Items</span><span className="n">{kes(q.money.items)}</span>
              {q.money.transport > 0 && <><span>Transport</span><span className="n">{kes(q.money.transport)}</span></>}
              {q.money.discount > 0 && <><span>Discount</span><span className="n">- {kes(q.money.discount)}</span></>}
              {q.money.damage > 0 && <><span>Damaged items</span><span className="n">{kes(q.money.damage)}</span></>}
              <span className="big">Total</span><span className="big n">{kes(q.money.total)}</span>
              {q.money.paid > 0 && <><span>Paid</span><span className="n">{kes(q.money.paid)}</span><span>Balance</span><span className="n">{kes(Math.max(0, q.money.balance))}</span></>}
              {!confirmed && <><span><b>Deposit to confirm</b></span><span className="n"><b>{kes(q.money.deposit)}</b></span></>}
            </div>
            {q.canAccept && <button className="cta" style={{ width: '100%', justifyContent: 'center', marginTop: 16 }} disabled={busy} onClick={accept}>{busy ? 'Accepting…' : 'Accept quote'}</button>}
            {held && <p className="note" style={{ marginTop: 16 }}>Items held until {niceDay(q.holdUntil)}. Pay the deposit by M-Pesa to confirm, using <b>{q.number}</b> as the reference.<br />{q.business.mpesa}</p>}
            {msg && <p role="status" style={{ marginTop: 12 }}>{msg}</p>}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
              <a className="ghost" href={pdf} target="_blank" rel="noopener">Download PDF</a>
              <a className="ghost" href={waLink(`Asc, about ${q.number}: `)} rel="noopener">Questions? WhatsApp</a>
            </div>
          </aside>
        </div>
        <div className="wrap"><details style={{ marginTop: 24 }}><summary>Terms</summary><ol className="mute">{q.business.terms.map((t) => <li key={t}>{t}</li>)}</ol></details></div>
      </section>
    </Site>
  );
}
