import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, kes, nice, LABEL } from '../api.js';

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api('/dashboard').then(setD).catch((e) => setErr(e.message)); }, []);
  if (err) return <p className="err">{err}</p>;
  if (!d) return <p className="mute">Loading…</p>;
  const n = (x, w) => `${x} ${w}${x === 1 ? '' : 's'}`;
  return (
    <>
      <div className="head">
        <h2>{nice(d.today)}: {n(d.jobs.length, 'job')} out, {n(d.followUps.length, 'client')} to call back</h2>
        <Link className="btn pri" to="/admin/quote">New quote</Link>
      </div>
      <div className="kpis">
        <div className="kpi"><b>{d.upcomingCount}</b><span>events in the next 7 days</span></div>
        <div className="kpi"><b>{kes(d.receivedThisMonth)}</b><span>received this month</span></div>
        <div className="kpi"><b>{kes(d.owed)}</b><span>balances still owed</span></div>
        <div className="kpi"><b>{d.followUps.length}</b><span>follow-ups waiting</span></div>
      </div>
      <div className="row g2">
        <section className="card">
          <h3>Jobs today and tomorrow</h3>
          {d.jobs.length ? d.jobs.map((b) => (
            <Link key={b._id} to={`/admin/bookings/${b._id}`} className="job" style={{ display: 'block', color: 'inherit', textDecoration: 'none' }}>
              <b>{b.client?.name}</b> · {b.eventType} <span className={`pill s-${b.status}`}>{LABEL[b.status]}</span>
              <div className="mute">{b.venue} · {b.guests} guests · crew: {b.crew?.length ? b.crew.map((c) => c.staff?.name).join(', ') : 'not assigned'}</div>
            </Link>
          )) : <p className="mute">No jobs out.</p>}
        </section>
        <section className="card">
          <h3>Call back</h3>
          {d.followUps.length ? d.followUps.map((b) => (
            <Link key={b._id} to={`/admin/bookings/${b._id}`} className="job t" style={{ display: 'block', color: 'inherit', textDecoration: 'none' }}>
              <b>{b.client?.name}</b> <span className={`pill s-${b.status}`}>{LABEL[b.status]}</span>
              <div className="mute">{b.client?.phone} · {b.eventType} on {nice(b.from)} · via {b.source}</div>
            </Link>
          )) : <p className="mute">Nobody waiting.</p>}
        </section>
      </div>
    </>
  );
}
