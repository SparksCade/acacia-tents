import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Logo } from './art.jsx';
import './public.css';

const KEY = 'acacia.eventlist';
const EMPTY = { from: '', to: '', guests: 100, eventType: 'Wedding (aroos)', items: {}, packages: {}, look: '' };
const Ctx = createContext(null);

function load() {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return EMPTY; }
}

/** The client's event list: date, guests, chosen items and packages. Kept on their device. */
export function EventListProvider({ children }) {
  const [list, setList] = useState(load);
  const [bizVersion, setBizVersion] = useState(0);
  // Business details come from the owner's Settings; the built-in values show until they load.
  useEffect(() => {
    fetch('/api/public/business').then((r) => (r.ok ? r.json() : null)).then((b) => {
      if (b && Array.isArray(b.phones) && b.phones.length) { Object.assign(BIZ, b); setBizVersion((v) => v + 1); setIcon(b.logo); }
    }).catch(() => {});
  }, []);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private mode */ } }, [list]);
  const api = useMemo(() => ({
    list,
    set: (patch) => setList((l) => ({ ...l, ...patch })),
    setItem: (it, qty) => setList((l) => {
      const items = { ...l.items };
      if (qty > 0) items[it.id] = { qty, name: it.name, unit: it.unit, perGuest: it.perGuest };
      else delete items[it.id];
      return { ...l, items };
    }),
    togglePackage: (p) => setList((l) => {
      const packages = { ...l.packages };
      if (packages[p.id]) delete packages[p.id]; else packages[p.id] = p.name;
      return { ...l, packages };
    }),
    setLook: (look) => setList((l) => ({ ...l, look })),
    clear: () => setList((l) => ({ ...EMPTY, from: l.from, to: l.to, guests: l.guests })),
    count: Object.keys(list.items).length + Object.keys(list.packages).length + (list.look ? 1 : 0),
    bizVersion
  }), [list, bizVersion]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
export const useEventList = () => useContext(Ctx);

export const BIZ = {
  phones: ['0720 500 057', '0726 268 492'],
  whatsapp: '254720500057',
  location: 'Near Garissa Library, Garissa',
  tiktok: 'https://www.tiktok.com/@acacia.tents.events',
  facebook: 'https://www.facebook.com/p/Acacia-Tent-100076238256855/'
};
export const waLink = (text) => `https://wa.me/${BIZ.whatsapp}?text=${encodeURIComponent(text)}`;
export const STATUS = { available: 'Available', few: 'Few left', call: 'Call us' };

const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const niceDay = (s) => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return `${d} ${MN[m - 1]} ${y}`; };

export function Site({ children }) {
  const { count } = useEventList();
  const nav = (to, t) => <NavLink to={to} end className={({ isActive }) => (isActive ? 'on' : '')}>{t}</NavLink>;
  return (
    <div className="pub">
      <header className="pbar">
        <div className="wrap">
          <Link to="/" className="logo">{BIZ.logo ? <img className="brandimg" src={`/api/public/photos/${BIZ.logo}`} alt="" /> : <Logo />}{BIZ.name || 'Acacia Tents & Events'}</Link>
          <nav className="links" aria-label="Main">{nav('/hire', 'Hire')}<a href="/#packages">Packages</a><a href="/#gallery">Gallery</a><a href="/#contact">Contact</a></nav>
          <Link className="cta" to="/request">My event{count > 0 && <span className="cnt" aria-label={`${count} chosen`}>{count}</span>}</Link>
        </div>
      </header>
      <main>{children}</main>
      <footer>
        <div className="wrap">
          <span>Acacia Tents &amp; Events · {BIZ.location} · {BIZ.phones.join(' / ')}</span>
          <span><a href={BIZ.tiktok} rel="noopener">TikTok</a> · <a href={BIZ.facebook} rel="noopener">Facebook</a> · <Link to="/admin">Staff sign in</Link></span>
        </div>
      </footer>
    </div>
  );
}

/** Quantity stepper used on the hire page and the event list. */
export function Stepper({ value, onChange, label, min = 0 }) {
  return (
    <div className="step">
      <button type="button" aria-label={`Fewer ${label}`} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
      <input type="number" inputMode="numeric" min={min} aria-label={`How many ${label}`} value={value} onChange={(e) => onChange(Math.max(min, Math.min(5000, +e.target.value || 0)))} />
      <button type="button" aria-label={`More ${label}`} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}

/** Plays only when tapped (or autoplay for the hero), never on data-saver or reduced-motion. */
export const quietMotion = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData === true;
  } catch { return false; }
};

/** Use the uploaded logo as the browser tab and home-screen icon. */
export function setIcon(logo) {
  if (!logo) return;
  const href = `/api/public/photos/${logo}`;
  for (const rel of ['icon', 'apple-touch-icon']) {
    let l = document.querySelector(`link[rel="${rel}"]`);
    if (!l) { l = document.createElement('link'); l.rel = rel; document.head.append(l); }
    l.removeAttribute('type');
    l.href = href;
  }
}
