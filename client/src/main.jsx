import React, { useState } from 'react';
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

function Login() {
  const nav = useNavigate();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  async function submit(e) {
    e.preventDefault();
    try {
      setSession(await api('/auth/login', { method: 'POST', body: { phone, password } }));
      nav('/');
    } catch (x) {
      setErr(x.message);
    }
  }
  return (
    <form className="card login" onSubmit={submit}>
      <h2>Acacia Tents &amp; Events</h2>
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
  if (!s) return <Navigate to="/login" replace />;
  const tab = (to, text) => <NavLink to={to} end className={({ isActive }) => (isActive ? 'on' : '')}>{text}</NavLink>;
  return (
    <>
      <header className="top">
        <div className="brand">
          <div><h1>Acacia Tents &amp; Events</h1><small>Garissa · bookings and hire desk</small></div>
          <div className="who">{s.user.name} ({s.user.role})<button onClick={() => { setSession(null); location.href = '/login'; }}>Sign out</button></div>
        </div>
        <nav className="nav">{tab('/', 'Today')}{tab('/calendar', 'Calendar')}{tab('/bookings', 'Bookings')}{tab('/quote', 'New quote')}{tab('/stock', 'Stock')}{tab('/payments', 'Payments')}{['owner', 'store'].includes(s.user.role) && tab('/catalogue', 'Prices & stock')}{s.user.role === 'owner' && tab('/staff', 'Staff')}</nav>
      </header>
      <main>{children}</main>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Shell><Dashboard /></Shell>} />
        <Route path="/bookings" element={<Shell><Bookings /></Shell>} />
        <Route path="/bookings/:id" element={<Shell><Bookings /></Shell>} />
        <Route path="/bookings/:id/edit" element={<Shell><QuoteBuilder /></Shell>} />
        <Route path="/calendar" element={<Shell><Calendar /></Shell>} />
        <Route path="/staff" element={<Shell><Staff /></Shell>} />
        <Route path="/catalogue" element={<Shell><Catalogue /></Shell>} />
        <Route path="/quote" element={<Shell><QuoteBuilder /></Shell>} />
        <Route path="/stock" element={<Shell><Stock /></Shell>} />
        <Route path="/payments" element={<Shell><Payments /></Shell>} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')).render(<App />);
