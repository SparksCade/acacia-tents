import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from './api.js';

const KEY = 'acacia.alerts.seen';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (v) => { try { localStorage.setItem(KEY, v); } catch { /* private mode */ } };

function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.18].forEach((t, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = i ? 990 : 740;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.16);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.18);
    });
    setTimeout(() => ctx.close(), 600);
  } catch { /* sound blocked until the page has been tapped once */ }
}

/** Polls for new website requests every minute while the app is open. */
export function useRequestAlerts() {
  const [count, setCount] = useState(0);
  const [toast, setToast] = useState(null);
  const last = useRef(0);
  const loc = useLocation();
  useEffect(() => {
    if (!read()) write(new Date().toISOString()); // first run: only alert for requests from now on
  }, []);
  useEffect(() => {
    // Opening Today marks everything as seen.
    if (loc.pathname === '/admin') { write(new Date().toISOString()); setCount(0); last.current = 0; }
  }, [loc.pathname]);
  useEffect(() => {
    let stop = false;
    async function poll() {
      if (document.hidden) return;
      try {
        const r = await api(`/alerts?since=${encodeURIComponent(read() || new Date().toISOString())}`);
        if (stop) return;
        if (r.count > last.current && r.latest[0]) {
          const b = r.latest[0];
          setToast({ id: b._id, text: `New website request ${b.number} from ${b.client?.name || 'a client'}` });
          beep();
        }
        last.current = r.count;
        setCount(r.count);
      } catch { /* offline: try again next minute */ }
    }
    poll();
    const t = setInterval(poll, 60_000);
    const onVis = () => !document.hidden && poll();
    document.addEventListener('visibilitychange', onVis);
    return () => { stop = true; clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, []);
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, '');
    document.title = count ? `(${count}) ${base}` : base;
  }, [count]);
  return { count, toast, closeToast: () => setToast(null) };
}

export function AlertToast({ toast, onClose }) {
  const nav = useNavigate();
  if (!toast) return null;
  return (
    <div className="alert-toast" role="alert">
      <span>{toast.text}</span>
      <button className="btn sm pri" onClick={() => { onClose(); nav(`/admin/bookings/${toast.id}`); }}>Open</button>
      <button className="btn sm" onClick={onClose} aria-label="Dismiss">✕</button>
    </div>
  );
}
