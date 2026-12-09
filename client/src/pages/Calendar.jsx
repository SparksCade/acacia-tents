import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, addDays, parseDay, toDay, today, LABEL } from '../api.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHOWN = ['quoted', 'tentative', 'confirmed', 'dispatched', 'setup', 'returned', 'closed'];

export default function Calendar() {
  const t = today();
  const [month, setMonth] = useState(t.slice(0, 7)); // 'YYYY-MM'
  const [list, setList] = useState([]);

  const first = `${month}-01`;
  const d0 = parseDay(first);
  const gridStart = addDays(first, -d0.getDay());
  const last = toDay(new Date(d0.getFullYear(), d0.getMonth() + 1, 0));
  const gridEnd = addDays(last, 6 - parseDay(last).getDay());
  const cells = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) cells.push(d);

  useEffect(() => { api(`/bookings?from=${gridStart}&to=${gridEnd}`).then((l) => setList(l.filter((b) => SHOWN.includes(b.status)))); }, [gridStart, gridEnd]);

  const shift = (n) => {
    const d = new Date(d0.getFullYear(), d0.getMonth() + n, 1);
    setMonth(toDay(d).slice(0, 7));
  };
  const inMonth = list.filter((b) => b.to >= first && b.from <= last);
  const confirmed = inMonth.filter((b) => !['quoted', 'tentative'].includes(b.status)).length;

  return (
    <>
      <div className="head">
        <h2>{MONTHS[d0.getMonth()]} {d0.getFullYear()}: {confirmed} confirmed, {inMonth.length - confirmed} pending</h2>
        <div className="chips">
          <button className="btn" onClick={() => shift(-1)} aria-label="Previous month">‹ Prev</button>
          <button className="btn" onClick={() => setMonth(t.slice(0, 7))}>This month</button>
          <button className="btn" onClick={() => shift(1)} aria-label="Next month">Next ›</button>
        </div>
      </div>
      <p className="mute">Green is confirmed or on site, yellow is quoted or held, grey is finished. Tap an event to open it.</p>
      <div className="cal cal-head" aria-hidden="true">{DAYS.map((d) => <b key={d}>{d}</b>)}</div>
      <div className="cal">
        {cells.map((d) => {
          const ev = list.filter((b) => d >= b.from && d <= b.to);
          const out = d.slice(0, 7) !== month;
          return (
            <div key={d} className={`day ${d === t ? 'today' : ''} ${ev.length ? 'has' : ''} ${out ? 'out' : ''}`}>
              <b>{DAYS[parseDay(d).getDay()]} {parseDay(d).getDate()}</b>
              {ev.map((b) => (
                <Link key={b._id} to={`/admin/bookings/${b._id}`} className={`ev ${['quoted', 'tentative'].includes(b.status) ? 't' : ''} ${['returned', 'closed'].includes(b.status) ? 'done' : ''}`} title={`${b.client?.name} · ${b.eventType} · ${LABEL[b.status]}`}>
                  {b.client?.name}
                </Link>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}
