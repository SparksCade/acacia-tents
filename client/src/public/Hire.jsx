import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { iconFor } from './art.jsx';
import { Site, STATUS, Stepper, useEventList } from './site.jsx';

const ORDER = ['Tents', 'Chairs', 'Tables', 'Decoration', 'Sound', 'Screens', 'Stage', 'Power', 'Catering'];
const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

export function DatePicker() {
  const { list, set } = useEventList();
  const min = todayStr();
  return (
    <div className="f">
      <div><label htmlFor="ev-from">Event date</label><input id="ev-from" type="date" min={min} value={list.from} onChange={(e) => set({ from: e.target.value, to: !list.to || list.to < e.target.value ? e.target.value : list.to })} /></div>
      <div><label htmlFor="ev-to">Last day</label><input id="ev-to" type="date" min={list.from || min} value={list.to || list.from} onChange={(e) => set({ to: e.target.value })} /></div>
      <div><label htmlFor="ev-guests">Guests</label><input id="ev-guests" type="number" min="1" max="5000" inputMode="numeric" value={list.guests} onChange={(e) => set({ guests: Math.max(0, Math.min(5000, +e.target.value || 0)) })} /></div>
    </div>
  );
}

export default function Hire() {
  const [params, setParams] = useSearchParams();
  const { list, setItem, togglePackage, count } = useEventList();
  const [cat, setCat] = useState(null);
  const [err, setErr] = useState('');
  const filter = params.get('c') || 'All';

  useEffect(() => {
    const q = new URLSearchParams();
    if (list.from) { q.set('from', list.from); q.set('to', list.to || list.from); q.set('guests', list.guests || 0); }
    const t = setTimeout(() => {
      fetch(`/api/public/catalogue?${q}`).then((r) => r.json()).then((d) => { setCat(d); setErr(''); }).catch(() => setErr('Could not load. Check your connection and try again.'));
    }, 250);
    return () => clearTimeout(t);
  }, [list.from, list.to, list.guests]);

  const cats = useMemo(() => {
    const c = [...new Set((cat?.items || []).map((i) => i.category))];
    const r = (x) => (ORDER.includes(x) ? ORDER.indexOf(x) : ORDER.length);
    return c.sort((a, b) => r(a) - r(b) || a.localeCompare(b));
  }, [cat]);
  const rank = (c) => (ORDER.includes(c) ? ORDER.indexOf(c) : ORDER.length);
  const items = (cat?.items || [])
    .filter((i) => filter === 'All' || i.category === filter || (filter === 'Chairs' && i.category === 'Tables'))
    .sort((a, b) => rank(a.category) - rank(b.category));
  const pill = (s) => s && <span className={`avail ${s}`}>{STATUS[s]}</span>;

  return (
    <Site>
      <div className="pick"><div className="wrap"><DatePicker /></div></div>
      <section className="band" style={{ paddingTop: 24 }}>
        <div className="wrap">
          <h2>{list.from ? 'What would you like for your event?' : 'Choose your date to see what is available'}</h2>
          <p className="lead">Add what you need to your event list. Prices depend on your date, guests and venue, so we send you a quote after your request. Several events can be served on the same day.</p>
          {err && <p className="note">{err}</p>}

          {(filter === 'All') && cat?.packages?.length > 0 && (
            <>
              <h3 style={{ font: '700 20px "Inter Tight",sans-serif', margin: '6px 0 12px' }}>Packages</h3>
              <div className="cards" style={{ marginBottom: 28 }}>
                {cat.packages.map((p) => {
                  const chosen = Boolean(list.packages[p.id]);
                  return (
                    <article key={p.id} className="card2">
                      <div className="pic">{p.photo ? <img src={`/api/public/photos/${p.photo}`} alt="" loading="lazy" /> : iconFor('Package')}{pill(p.status)}</div>
                      <div className="body">
                        <h3>{p.name}</h3>
                        <p>{p.description || `Includes ${p.includes.join(', ')}.`}</p>
                        <div className="row2"><button className={chosen ? 'ghost' : 'cta'} onClick={() => togglePackage(p)}>{chosen ? 'Added ✓' : 'Add package'}</button></div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}

          <div className="chipbar" role="tablist" aria-label="Category">
            {['All', ...cats].map((c) => <button key={c} role="tab" aria-selected={filter === c} className={filter === c ? 'on' : ''} onClick={() => setParams(c === 'All' ? {} : { c })}>{c}</button>)}
          </div>
          <div className="cards">
            {items.map((i) => {
              const qty = list.items[i.id]?.qty || 0;
              const start = i.perGuest ? Math.max(1, list.guests || 1) : 1;
              return (
                <article key={i.id} className="card2">
                  <div className="pic">{i.photo ? <img src={`/api/public/photos/${i.photo}`} alt="" loading="lazy" /> : iconFor(i.category)}{pill(i.status)}</div>
                  <div className="body">
                    <h3>{i.name}</h3>
                    <p>{i.description || `Priced per ${i.unit}. Call for price.`}</p>
                    <div className="row2">
                      {qty > 0
                        ? <><Stepper value={qty} onChange={(v) => setItem(i, v)} label={i.unit + 's'} /><button className="ghost" onClick={() => setItem(i, 0)}>Remove</button></>
                        : <button className="cta" onClick={() => setItem(i, start)}>Add</button>}
                    </div>
                    {i.status === 'call' && <p style={{ fontSize: 14 }}>Fully booked on your date. Add it anyway and we will try to arrange it.</p>}
                  </div>
                </article>
              );
            })}
            {cat && !items.length && <p className="mute">Nothing in this category yet.</p>}
            {!cat && !err && <p className="mute">Loading…</p>}
          </div>
        </div>
      </section>
      {count > 0 && (
        <div className="tray"><div className="wrap">
          <span>{count} thing{count > 1 ? 's' : ''} on your event list</span>
          <Link className="cta" to="/request">Review and send request</Link>
        </div></div>
      )}
    </Site>
  );
}
