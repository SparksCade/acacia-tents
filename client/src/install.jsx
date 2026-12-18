// "Install the app" card for phones and computers, for clients (Acacia Tents) and staff (Acacia Staff).
// Android and desktop Chrome/Edge: the browser's own install prompt behind our Install button.
// iPhone/iPad Safari has no install prompt, so the card shows the two Share-menu steps instead.
import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

let deferred = null; // the browser's install prompt, kept until the person taps Install
const listeners = new Set();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((fn) => fn());
  });
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }
}

const WAIT_DAYS = 7; // after "Not now", ask again a week later
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isIosSafari = () => isIos() && !/crios|fxios|edgios|opios/i.test(navigator.userAgent);
const read = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
const write = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* private mode */ } };

const TEXT = {
  client: {
    title: 'Install Acacia Tents',
    body: 'Add our app to your phone: see our looks, plan your event and follow your quote in one tap.'
  },
  staff: {
    title: 'Install Acacia Staff',
    body: 'Open bookings, quotes, stock and payments straight from your home screen, like an app.'
  }
};

/** Points the page at the right app (client or staff) as people move between the website and /admin. */
function useManifest(staff) {
  useEffect(() => {
    let link = document.querySelector('link[rel="manifest"]');
    if (!link) { link = document.createElement('link'); link.rel = 'manifest'; document.head.appendChild(link); }
    const href = staff ? '/admin.webmanifest' : '/manifest.webmanifest';
    if (link.getAttribute('href') !== href) link.setAttribute('href', href);
    const title = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (title) title.setAttribute('content', staff ? 'Acacia Staff' : 'Acacia Tents');
  }, [staff]);
}

export default function InstallPrompt() {
  const { pathname } = useLocation();
  const staff = pathname.startsWith('/admin');
  useManifest(staff);
  const key = `acacia-install-later-${staff ? 'staff' : 'client'}`;
  // Not on the sign-in page or on a client's quote link: those people are busy with one task.
  const quietPage = pathname === '/admin/login' || pathname.startsWith('/q/') || pathname.startsWith('/request');
  const [, setTick] = useState(0);
  const [ready, setReady] = useState(false);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    const fn = () => setTick((n) => n + 1);
    listeners.add(fn);
    const t = setTimeout(() => setReady(true), staff ? 1500 : 5000); // let the page settle first
    return () => { listeners.delete(fn); clearTimeout(t); };
  }, [staff]);

  const snoozed = Date.now() - read(key) < WAIT_DAYS * 864e5;
  const ios = isIosSafari();
  if (closed || !ready || quietPage || snoozed || standalone() || !(deferred || ios)) return null;

  const later = () => { write(key, Date.now()); setClosed(true); };
  async function install() {
    if (!deferred) return;
    const e = deferred;
    deferred = null;
    e.prompt();
    try {
      const { outcome } = await e.userChoice;
      if (outcome !== 'accepted') write(key, Date.now());
    } catch { /* prompt closed */ }
    setClosed(true);
  }

  const t = TEXT[staff ? 'staff' : 'client'];
  return (
    <div className="install-card" role="dialog" aria-labelledby="install-title" aria-describedby="install-body">
      <img className="install-icon" src="/icons/icon-192.png" alt="" width="56" height="56" />
      <div className="install-main">
        <h2 id="install-title">{t.title}</h2>
        {ios ? (
          <p id="install-body">
            Tap <b>Share</b> <ShareIcon /> at the bottom of Safari, then <b>Add to Home Screen</b>.
          </p>
        ) : (
          <p id="install-body">{t.body}</p>
        )}
        <div className="install-actions">
          {ios ? (
            <button className="install-yes" onClick={later}>Got it</button>
          ) : (
            <>
              <button className="install-yes" onClick={install}>Install</button>
              <button className="install-no" onClick={later}>Not now</button>
            </>
          )}
        </div>
      </div>
      <button className="install-x" onClick={later} aria-label="Close">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
      </button>
    </div>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-label="Share" style={{ verticalAlign: '-2px' }}>
      <path d="M12 3v12M8 7l4-4 4 4M6 11v9h12v-9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
