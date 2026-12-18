import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { lookById } from '../looks.js';
import { api, apiBlob, getSession, kes, nice, shareMessage, waNumber, DOC_LABEL, LABEL, NEXT } from '../api.js';

const FILTERS = [['open', 'Open jobs'], ['', 'Everything'], ...Object.entries(LABEL)];

export default function Bookings() {
  const { id } = useParams();
  const [filter, setFilter] = useState('open');
  const [list, setList] = useState([]);
  const load = useCallback(() => api(`/bookings?status=${filter}`).then(setList), [filter]);
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <div className="head"><h2>Bookings</h2><Link className="btn pri" to="/admin/quote">New quote</Link></div>
      <div className="head" style={{ marginTop: 12 }}>
        <span className="mute">{list.length} shown</span>
        <div style={{ width: 'min(100%,220px)' }}><label htmlFor="flt">Show</label>
          <select id="flt" value={filter} onChange={(e) => setFilter(e.target.value)}>{FILTERS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
      </div>
      <div className="scroll"><table><thead><tr><th>No.</th><th>Client</th><th>Event</th><th>Date</th><th>Status</th><th className="n">Total</th><th className="n">Balance</th></tr></thead><tbody>
        {list.map((b) => (
          <tr key={b._id}>
            <td><Link to={`/admin/bookings/${b._id}`}>{b.number}</Link></td>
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
  const [staff, setStaff] = useState([]);
  const [crewWarn, setCrewWarn] = useState([]);
  const role = getSession()?.user?.role;
  useEffect(() => { api('/staff').then(setStaff).catch(() => {}); }, []);
  const load = useCallback(() => api(`/bookings/${id}`).then((x) => { setB(x); setCrewWarn(x.crewWarnings || []); setPay((p) => ({ ...p, amount: Math.max(0, ['quoted', 'tentative'].includes(x.status) ? x.money.deposit - x.money.paid : x.money.balance) })); }), [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && nav('/admin/bookings');
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nav]);
  if (!b) return null;
  const close = () => nav('/admin/bookings');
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
  const editable = ['enquiry', 'quoted', 'tentative'].includes(b.status) || role === 'owner';
  const finished = ['closed', 'lost', 'released'].includes(b.status);
  const crew = (b.crew || []).map((c) => ({ staff: c.staff?._id ?? c.staff, name: c.staff?.name, lead: c.lead, attended: c.attended }));
  const saveCrew = async (list, ok) => {
    setMsg('');
    try {
      const r = await api(`/bookings/${id}/crew`, { method: 'POST', body: { crew: list } });
      setMsg(ok); await load(); setCrewWarn(r.warnings);
    } catch (e) { setMsg(e.message); }
  };
  const nameOf = (sid) => staff.find((x) => x._id === String(sid))?.name || crew.find((c) => String(c.staff) === String(sid))?.name || 'Someone';

  return (
    <div className="ov on" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="panel" role="dialog" aria-label={`Booking ${b.number}`}>
        <div className="head">
          <div><h2 style={{ fontSize: 26 }}>{b.client.name}</h2>
            <div className="mute">{[b.number, b.eventType, nice(b.from) + (b.to !== b.from ? ` to ${nice(b.to)}` : ''), b.venue, b.guests && `${b.guests} guests`].filter(Boolean).join(' · ')}</div></div>
          <div className="chips" style={{ margin: 0 }}>
            {editable && !finished && <button className="btn" onClick={() => nav(`/admin/bookings/${id}/edit`)}>Edit</button>}
            <button className="btn" onClick={close}>Close</button>
          </div>
        </div>
        <p><span className={`pill s-${b.status}`}>{LABEL[b.status]}</span> <span className="mute">· {b.client.phone} · via {b.source}{b.lpoNumber && ` · ${b.lpoNumber}`}{b.holdUntil && b.status === 'tentative' && ` · held until ${nice(b.holdUntil)}`}</span></p>
        {lookById(b.look) && (
          <div className="note-staff" style={{ display: 'grid', gap: 8 }}>
            <b>Look: {lookById(b.look).name}</b>
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto' }}>{lookById(b.look).photos.map((p) => <a key={p} href={p} target="_blank" rel="noopener"><img src={p} alt="" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 8 }} /></a>)}</div>
          </div>
        )}
        {b.clientNotes && <p className="note-staff"><b>Client wrote:</b> {b.clientNotes}</p>}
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
        <ShareBox b={b} setMsg={setMsg} />
        <div className="head" style={{ marginTop: 16 }}>
          <h3 style={{ margin: 0 }}>Crew</h3>
          {!['enquiry', 'lost', 'released'].includes(b.status) && <button className="btn sm" onClick={async () => {
            setMsg('');
            try {
              const blob = await apiBlob(`/bookings/${b._id}/pdf?type=jobsheet`);
              const u = URL.createObjectURL(new File([blob], `${b.number}-job-sheet.pdf`, { type: 'application/pdf' }));
              if (!window.open(u, '_blank', 'noopener')) { const a = Object.assign(document.createElement('a'), { href: u, download: `${b.number}-job-sheet.pdf` }); document.body.append(a); a.click(); a.remove(); }
              setTimeout(() => URL.revokeObjectURL(u), 60000);
            } catch (e) { setMsg(e.message); }
          }}>Print job sheet</button>}
        </div>
        {crew.map((c) => (
          <div key={c.staff} className="crew-row">
            <b style={{ minWidth: '9em' }}>{c.name}</b>
            <label><input type="checkbox" checked={c.lead} disabled={finished} onChange={(e) => saveCrew(crew.map((x) => (x.staff === c.staff ? { ...x, lead: e.target.checked } : x)), `${c.name} ${e.target.checked ? 'is' : 'is no longer'} crew lead.`)} />Lead</label>
            <label><input type="checkbox" checked={c.attended} disabled={finished} onChange={(e) => saveCrew(crew.map((x) => (x.staff === c.staff ? { ...x, attended: e.target.checked } : x)), `Attendance saved for ${c.name}.`)} />Came to work</label>
            {!finished && <button className="btn sm" onClick={() => saveCrew(crew.filter((x) => x.staff !== c.staff), `${c.name} removed.`)}>Remove</button>}
          </div>
        ))}
        {!crew.length && <p className="mute">No crew assigned yet.</p>}
        {!finished && (
          <div className="form" style={{ marginTop: 8 }}>
            <div><label htmlFor="add-crew">Add to this job</label>
              <select id="add-crew" value="" onChange={(e) => e.target.value && saveCrew([...crew, { staff: e.target.value, lead: !crew.length }], `${nameOf(e.target.value)} added.`)}>
                <option value="">Choose a person…</option>
                {staff.filter((x) => !crew.some((c) => String(c.staff) === x._id)).map((x) => <option key={x._id} value={x._id}>{x.name} ({x.role})</option>)}
              </select></div>
          </div>
        )}
        {crewWarn.length > 0 && <div className="warnbox">{crewWarn.map((w) => `${nameOf(w.staff)} is also on ${w.booking} (${nice(w.from)}${w.to !== w.from ? ` to ${nice(w.to)}` : ''})`).join('. ')}.</div>}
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

// Share the booking with the client: PDF file (phones), download + WhatsApp (laptops), or the online link.
function ShareBox({ b, setMsg }) {
  const [busy, setBusy] = useState('');
  const types = ['quote'];
  if (['confirmed', 'dispatched', 'setup', 'returned', 'closed'].includes(b.status)) types.push('confirmation');
  if (b.money.paid > 0) types.push('receipt');
  const defaultType = types.includes('confirmation') ? (b.money.paid >= b.money.total ? 'receipt' : 'confirmation') : 'quote';
  const [type, setType] = useState(defaultType);

  async function link() {
    if (type !== 'quote') return null;
    const r = await api(`/bookings/${b._id}/share`, { method: 'POST' });
    return r.url;
  }
  async function getFile() {
    const blob = await apiBlob(`/bookings/${b._id}/pdf?type=${type}`);
    return new File([blob], `${b.number}-${DOC_LABEL[type].replace(/ /g, '-')}.pdf`, { type: 'application/pdf' });
  }
  async function share() {
    setBusy('share'); setMsg('');
    try {
      const [file, url] = await Promise.all([getFile(), link()]);
      const text = shareMessage(b, type, url);
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text, title: `${DOC_LABEL[type]} ${b.number}` });
        setMsg('Shared. Pick WhatsApp and the client in the share menu.');
      } else {
        download(file);
        window.open(`https://wa.me/${waNumber(b.client.phone)}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
        setMsg('PDF downloaded and WhatsApp opened with the message. Attach the PDF in the chat.');
      }
    } catch (e) {
      if (e.name !== 'AbortError') setMsg(e.message);
    } finally { setBusy(''); }
  }
  function download(file) {
    const u = URL.createObjectURL(file);
    const a = Object.assign(document.createElement('a'), { href: u, download: file.name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
  async function open() {
    setBusy('open'); setMsg('');
    try { const f = await getFile(); window.open(URL.createObjectURL(f), '_blank', 'noopener') || download(f); } catch (e) { setMsg(e.message); } finally { setBusy(''); }
  }
  async function copyLink() {
    setBusy('copy'); setMsg('');
    try { const r = await api(`/bookings/${b._id}/share`, { method: 'POST' }); await navigator.clipboard.writeText(r.url); setMsg('Quote link copied.'); }
    catch (e) { setMsg(e.message || 'Copy blocked.'); } finally { setBusy(''); }
  }
  return (
    <>
      <h3 style={{ marginTop: 16 }}>Send to client</h3>
      <div className="chips" role="radiogroup" aria-label="Document">
        {types.map((t) => <button key={t} role="radio" aria-checked={type === t} className={`btn sm ${type === t ? 'pri' : ''}`} onClick={() => setType(t)}>{DOC_LABEL[t]}</button>)}
      </div>
      <div className="chips">
        <button className="btn pri" disabled={!!busy} onClick={share}>{busy === 'share' ? 'Preparing…' : 'Share PDF on WhatsApp'}</button>
        <button className="btn" disabled={!!busy} onClick={open}>{busy === 'open' ? 'Preparing…' : 'View PDF'}</button>
        {type === 'quote' && <button className="btn" disabled={!!busy} onClick={copyLink}>Copy online quote link</button>}
      </div>
      {b.acceptedOnlineAt && <p className="ok" style={{ margin: 0 }}>The client accepted this quote online.</p>}
    </>
  );
}
