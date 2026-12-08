import { useEffect, useState } from 'react';
import { api, nice, today } from '../api.js';

export default function Stock() {
  const [day, setDay] = useState(today());
  const [rows, setRows] = useState([]);
  useEffect(() => { api(`/stock?date=${day}`).then(setRows); }, [day]);
  const full = rows.filter((r) => r.free <= 0).length;
  return (
    <>
      <div className="head">
        <h2>Stock on {nice(day)}: {full ? `${full} item${full > 1 ? 's' : ''} fully booked` : 'everything available'}</h2>
        <div style={{ width: 'min(100%,220px)' }}><label htmlFor="sd">Check a date</label><input id="sd" type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} /></div>
      </div>
      <p className="mute">Counts include items out for setup the day before an event.</p>
      <div className="card scroll"><table><thead><tr><th>Item</th><th className="n">Owned</th><th className="n">Booked</th><th className="n">Free</th><th style={{ width: '30%' }}>Use</th></tr></thead><tbody>
        {rows.map((r) => {
          const p = r.qtyOwned ? (r.booked / r.qtyOwned) * 100 : 0;
          return (
            <tr key={r._id}>
              <td>{r.name}<div className="mute">{r.category}</div></td>
              <td className="n">{r.qtyOwned}</td><td className="n">{r.booked}</td>
              <td className={`n ${r.free <= 0 ? 'no' : ''}`}>{r.free}</td>
              <td><div className="bar"><i className={p >= 100 ? 'full' : p >= 75 ? 'hi' : ''} style={{ width: `${Math.min(100, p)}%` }} /></div></td>
            </tr>
          );
        })}
      </tbody></table></div>
    </>
  );
}
