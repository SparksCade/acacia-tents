import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, kes, nice } from '../api.js';

export default function Payments() {
  const [pays, setPays] = useState([]);
  const [owing, setOwing] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => {
    api('/payments').then(setPays).catch((e) => setErr(e.message));
    api('/bookings?status=open').then((l) => setOwing(l.filter((b) => ['confirmed', 'dispatched', 'setup', 'returned'].includes(b.status) && b.money.balance > 0)));
  }, []);
  const total = owing.reduce((s, b) => s + b.money.balance, 0);
  return (
    <>
      <div className="head"><h2>{kes(total)} still owed across {owing.length} booking{owing.length === 1 ? '' : 's'}</h2></div>
      {err && <p className="err">{err}</p>}
      <div className="row g2" style={{ marginTop: 14 }}>
        <section className="card"><h3>Balances to collect</h3><div className="scroll"><table><thead><tr><th>Client</th><th>Event date</th><th className="n">Paid</th><th className="n">Balance</th></tr></thead><tbody>
          {owing.map((b) => <tr key={b._id}><td><Link to={`/admin/bookings/${b._id}`}>{b.client?.name}</Link>{b.lpoNumber && <div className="mute">{b.lpoNumber}</div>}</td><td style={{ whiteSpace: 'nowrap' }}>{nice(b.from)}</td><td className="n">{kes(b.money.paid)}</td><td className="n no">{kes(b.money.balance)}</td></tr>)}
        </tbody></table></div></section>
        <section className="card"><h3>Payments received</h3><div className="scroll"><table><thead><tr><th>Date</th><th>Client</th><th>Method</th><th className="n">Amount</th></tr></thead><tbody>
          {pays.map((p) => <tr key={p._id}><td style={{ whiteSpace: 'nowrap' }}>{nice(p.receivedOn)}</td><td>{p.booking?.client?.name}<div className="mute">{p.booking?.number}</div></td><td>{p.method}<div className="mute">{p.reference}</div></td><td className="n">{p.reversed ? <s>{kes(p.amount)}</s> : kes(p.amount)}</td></tr>)}
        </tbody></table></div></section>
      </div>
    </>
  );
}
