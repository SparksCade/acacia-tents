import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import './styles.css';
import { api, getSession, setSession } from './api.js';
import Dashboard from './pages/Dashboard.jsx';
import Bookings from './pages/Bookings.jsx';
import QuoteBuilder from './pages/QuoteBuilder.jsx';
import Stock from './pages/Stock.jsx';
import Payments from './pages/Payments.jsx';
import Calendar from './pages/Calendar.jsx';
import Staff from './pages/Staff.jsx';
import Catalogue from './pages/Catalogue.jsx';
import WebsiteAdmin from './pages/WebsiteAdmin.jsx';
import Settings from './pages/Settings.jsx';
import { AlertToast, useRequestAlerts } from './alerts.jsx';
import { EventListProvider, setIcon } from './public/site.jsx';
import Home from './public/Home.jsx';
import { Logo } from './public/art.jsx';
import Hire from './public/Hire.jsx';
import Request, { Sent } from './public/Request.jsx';
import QuotePage from './public/QuotePage.jsx';
import InstallPrompt from './install.jsx';

function Login() {
  const nav = useNavigate();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  async function submit(e) {
    e.preventDefault();
    try {
      setSession(await api('/auth/login', { method: 'POST', body: { phone, password } }));
      nav('/admin');
    } catch (x) {
      setErr(x.message);
    }
  }
  return (
    <form className="card login" onSubmit={submit}>
      <div className="brandrow" style={{ marginBottom: 6 }}><Logo size={44} /><h2>Acacia Tents &amp; Events</h2></div>
      <p className="mute">Staff sign in</p>
      <label htmlFor="phone">Phone</label>
      <input id="phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="username" />
      <label htmlFor="pw" style={{ marginTop: 12 }}>Password</label>
      <input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      <button className="btn pri" style={{ marginTop: 16, width: '100%' }}>Sign in</button>
      {err && <p className="err">{err}</p>}
    </form>
  );
}

function Shell({ children }) {
  const s = getSession();
  if (!s) return <Navigate to="/admin/login" replace />;
  return <ShellInner s={s}>{children}</ShellInner>;
}

function ShellInner({ s, children }) {
  const { count, toast, closeToast } = useRequestAlerts();
  const [logo, setLogo] = useState(null);
  useEffect(() => { fetch('/api/public/business').then((r) => r.json()).then((b) => { setLogo(b.logo || null); setIcon(b.logo); }).catch(() => {}); }, []);
  const tab = (to, text) => <NavLink to={`/admin${to}`} end className={({ isActive }) => (isActive ? 'on' : '')}>{text}</NavLink>;
  return (
    <>
      <header className="top">
        <div className="brand">
          <div className="brandrow">{logo ? <img className="brandimg" src={`/api/public/photos/${logo}`} alt="" /> : <span className="brandimg mark"><Logo size={40} /></span>}<div><h1>Acacia Tents &amp; Events</h1><small>Garissa · bookings and hire desk</small></div></div>
          <div className="who">{s.user.name} ({s.user.role})<button onClick={() => { setSession(null); location.href = '/admin/login'; }}>Sign out</button></div>
        </div>
        <nav className="nav"><NavLink to="/admin" end className={({ isActive }) => (isActive ? 'on' : '')}>Today{count > 0 && <span className="badge" aria-label={`${count} new website requests`}>{count}</span>}</NavLink>{tab('/calendar', 'Calendar')}{tab('/bookings', 'Bookings')}{tab('/quote', 'New quote')}{tab('/stock', 'Stock')}{tab('/payments', 'Payments')}{['owner', 'store'].includes(s.user.role) && tab('/catalogue', 'Prices & stock')}{s.user.role === 'owner' && tab('/website', 'Website')}{s.user.role === 'owner' && tab('/staff', 'Staff')}{tab('/settings', 'Settings')}</nav>
      </header>
      <main>{children}</main>
      <AlertToast toast={toast} onClose={closeToast} />
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <EventListProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/hire" element={<Hire />} />
        <Route path="/request" element={<Request />} />
        <Route path="/request/sent/:number" element={<Sent />} />
        <Route path="/q/:token" element={<QuotePage />} />
        <Route path="/login" element={<Navigate to="/admin/login" replace />} />
        <Route path="/admin/login" element={<Login />} />
        <Route path="/admin" element={<Shell><Dashboard /></Shell>} />
        <Route path="/admin/calendar" element={<Shell><Calendar /></Shell>} />
        <Route path="/admin/bookings" element={<Shell><Bookings /></Shell>} />
        <Route path="/admin/bookings/:id" element={<Shell><Bookings /></Shell>} />
        <Route path="/admin/bookings/:id/edit" element={<Shell><QuoteBuilder /></Shell>} />
        <Route path="/admin/quote" element={<Shell><QuoteBuilder /></Shell>} />
        <Route path="/admin/stock" element={<Shell><Stock /></Shell>} />
        <Route path="/admin/payments" element={<Shell><Payments /></Shell>} />
        <Route path="/admin/staff" element={<Shell><Staff /></Shell>} />
        <Route path="/admin/catalogue" element={<Shell><Catalogue /></Shell>} />
        <Route path="/admin/website" element={<Shell><WebsiteAdmin /></Shell>} />
        <Route path="/admin/settings" element={<Shell><Settings /></Shell>} />
        <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <InstallPrompt />
      </EventListProvider>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')).render(<App />);
