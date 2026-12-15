import { useEffect, useState } from 'react';
import { api, apiBlob, getSession } from '../api.js';
import { photoUrl, uploadPhoto } from '../photo.js';

const DAY = 864e5;
export const backupAge = (at) => (at ? Math.floor((Date.now() - new Date(at)) / DAY) : null);

export default function Settings() {
  const owner = getSession()?.user?.role === 'owner';
  return (
    <>
      <div className="head"><h2>Settings</h2></div>
      <div className="row g2" style={{ marginTop: 14 }}>
        {owner && <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}><LogoCard /><Business /></div>}
        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          {owner && <Backup />}
          <MyPassword />
        </div>
      </div>
    </>
  );
}

function Business() {
  const [b, setB] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api('/settings').then((d) => setB({ ...d, phones: (d.phones || []).join(', '), terms: (d.terms || []).join('\n') })).catch((e) => setMsg(e.message));
  }, []);
  if (!b) return <section className="card"><p className="mute">{msg || 'Loading…'}</p></section>;
  const f = (k) => ({ id: `s-${k}`, value: b[k] ?? '', onChange: (e) => setB({ ...b, [k]: e.target.value }) });
  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      const d = await api('/settings', { method: 'PUT', body: { name: b.name, tagline: b.tagline, location: b.location, phones: b.phones, whatsapp: b.whatsapp, mpesa: b.mpesa, terms: b.terms, tiktok: b.tiktok, facebook: b.facebook } });
      setB({ ...d, phones: d.phones.join(', '), terms: d.terms.join('\n') });
      setMsg('Saved. New PDFs, the website and quote pages use these details now.');
    } catch (x) { setMsg(x.message); } finally { setBusy(false); }
  }
  return (
    <form className="card" onSubmit={save}>
      <h3>Business details</h3>
      <p className="mute" style={{ marginTop: -6 }}>Shown on every quotation, confirmation and receipt, on the website and on the client's quote page.</p>
      <div className="form">
        <div><label htmlFor="s-name">Business name</label><input {...f('name')} required maxLength={80} /></div>
        <div><label htmlFor="s-tagline">Tagline</label><input {...f('tagline')} maxLength={120} /></div>
        <div><label htmlFor="s-location">Location</label><input {...f('location')} maxLength={120} /></div>
        <div><label htmlFor="s-phones">Phone numbers (comma between)</label><input {...f('phones')} required /></div>
        <div><label htmlFor="s-whatsapp">WhatsApp number for clients</label><input {...f('whatsapp')} inputMode="tel" /></div>
        <div><label htmlFor="s-tiktok">TikTok link</label><input {...f('tiktok')} /></div>
      </div>
      <div style={{ marginTop: 12 }}>
        <label htmlFor="s-mpesa">How clients pay (printed on documents)</label>
        <input {...f('mpesa')} maxLength={200} placeholder="e.g. M-Pesa Paybill 123456, account: your booking number" />
        {/to be confirmed/i.test(b.mpesa) && <p className="no" style={{ fontSize: 14, margin: '6px 0 0' }}>Still a placeholder. Add the real Paybill or Till before sending quotes.</p>}
      </div>
      <div style={{ marginTop: 12 }}>
        <label htmlFor="s-terms">Terms, one per line (printed on documents)</label>
        <textarea {...f('terms')} rows={7} style={{ width: '100%', padding: 10, border: '1px solid var(--line)', borderRadius: 10, font: 'inherit', fontSize: 15, background: 'var(--bg)', color: 'var(--ink)' }} />
      </div>
      <div className="chips" style={{ marginTop: 12 }}><button className="btn pri" disabled={busy}>{busy ? 'Saving…' : 'Save details'}</button></div>
      {msg && <p role="status" className="mute">{msg}</p>}
      <p className="mute" style={{ fontSize: 14 }}>
        New-request SMS: {b.smsAlerts ? 'on.' : 'off. To get an SMS for every website request, add AT_USERNAME, AT_API_KEY and ALERT_PHONES in Render (Africa\'s Talking account). The staff app alerts you either way.'}
      </p>
    </form>
  );
}

function Backup() {
  const [at, setAt] = useState(undefined);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { api('/settings').then((d) => setAt(d.lastBackupAt || null)).catch(() => setAt(null)); }, []);
  async function download(photos) {
    setBusy(photos ? 'photos' : 'data'); setMsg('');
    try {
      const blob = await apiBlob(`/backup${photos ? '?photos=1' : ''}`);
      const name = `acacia-backup-${new Date().toLocaleDateString('en-CA')}${photos ? '-with-photos' : ''}.json`;
      const u = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement('a'), { href: u, download: name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 5000);
      setAt(new Date().toISOString());
      setMsg(`Saved ${name} (${Math.round(blob.size / 1024)} KB). Keep a copy off this phone too, e.g. in Google Drive or email it to yourself.`);
    } catch (e) { setMsg(e.message); } finally { setBusy(''); }
  }
  const age = backupAge(at);
  return (
    <section className="card">
      <h3>Backup</h3>
      <p className="mute" style={{ marginTop: -6 }}>The free database plan keeps no copies for you. Download a backup every week; it holds every booking, payment, client, item and setting.</p>
      <p className={age === null || age > 7 ? 'no' : 'ok'} style={{ margin: '0 0 10px' }}>
        {at === undefined ? 'Checking…' : age === null ? 'No backup yet.' : age === 0 ? 'Last backup: today.' : `Last backup: ${age} day${age > 1 ? 's' : ''} ago.`}
      </p>
      <div className="chips">
        <button className="btn pri" disabled={!!busy} onClick={() => download(false)}>{busy === 'data' ? 'Preparing…' : 'Download backup'}</button>
        <button className="btn" disabled={!!busy} onClick={() => download(true)}>{busy === 'photos' ? 'Preparing…' : 'With photos (larger)'}</button>
      </div>
      {msg && <p role="status" className="mute">{msg}</p>}
      <p className="mute" style={{ fontSize: 14 }}>The file contains client phone numbers and staff logins. Store it privately.</p>
    </section>
  );
}

function MyPassword() {
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [msg, setMsg] = useState('');
  async function save(e) {
    e.preventDefault();
    setMsg('');
    if (f.next !== f.again) return setMsg('The two new passwords are different.');
    try {
      await api('/auth/password', { method: 'POST', body: { current: f.current, next: f.next } });
      setF({ current: '', next: '', again: '' });
      setMsg('Password changed. Use it next time you sign in.');
    } catch (x) { setMsg(x.message); }
  }
  return (
    <form className="card" onSubmit={save}>
      <h3>My password</h3>
      <div className="form">
        <div><label htmlFor="pw-cur">Current password</label><input id="pw-cur" type="password" autoComplete="current-password" required value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></div>
        <div><label htmlFor="pw-new">New password</label><input id="pw-new" type="password" autoComplete="new-password" required minLength={8} value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></div>
        <div><label htmlFor="pw-again">New password again</label><input id="pw-again" type="password" autoComplete="new-password" required minLength={8} value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} /></div>
      </div>
      <div className="chips" style={{ marginTop: 12 }}><button className="btn pri">Change password</button></div>
      {msg && <p role="status" className="mute">{msg}</p>}
    </form>
  );
}

function LogoCard() {
  const [logo, setLogo] = useState(undefined);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api('/settings').then((d) => setLogo(d.logo || '')).catch(() => setLogo('')); }, []);
  async function pick(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true); setMsg('');
    try {
      const p = await uploadPhoto(f, { caption: 'Logo', max: 600, keepPng: true });
      const d = await api('/settings', { method: 'PUT', body: { logo: p._id } });
      setLogo(d.logo);
      setMsg('Logo saved. It now shows on PDFs, the website, the staff app and the browser tab.');
    } catch (x) { setMsg(x.message); } finally { setBusy(false); }
  }
  async function remove() {
    try { await api('/settings', { method: 'PUT', body: { logo: '' } }); setLogo(''); setMsg('Logo removed. The acacia mark is used instead.'); } catch (x) { setMsg(x.message); }
  }
  return (
    <section className="card">
      <h3>Logo</h3>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <div className="logo-tile">{logo ? <img src={photoUrl(logo)} alt="Business logo" /> : <svg viewBox="0 0 32 32" aria-label="Acacia mark (default)"><path d="M3 13c4-4 10-5 13-5s9 1 13 5c-4 1-8 1-13 1S7 14 3 13z" fill="#f2b705" /><path d="M16 14v12" stroke="#f2b705" strokeWidth="2.2" strokeLinecap="round" /><path d="M8 28h16" stroke="#cfe3d7" strokeWidth="2" strokeLinecap="round" /></svg>}</div>
        <div style={{ flex: '1 1 220px' }}>
          <p className="mute" style={{ margin: '0 0 8px' }}>{logo ? 'Your logo.' : 'No logo uploaded yet: the acacia mark is used.'} Best: a square PNG with a transparent background, at least 400 × 400 px.</p>
          <div className="chips" style={{ margin: 0 }}>
            <label className="btn pri" style={{ position: 'relative' }}>{busy ? 'Uploading…' : logo ? 'Change logo' : 'Upload logo'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} disabled={busy} aria-label="Upload logo" style={{ position: 'absolute', inset: 0, opacity: 0 }} /></label>
            {logo && <button className="btn" onClick={remove}>Use acacia mark</button>}
          </div>
        </div>
      </div>
      {msg && <p role="status" className="mute">{msg}</p>}
    </section>
  );
}
