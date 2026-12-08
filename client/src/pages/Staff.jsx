import { useCallback, useEffect, useState } from 'react';
import { api, getSession } from '../api.js';

const ROLES = [
  ['owner', 'Owner / admin'], ['booking', 'Booking officer'], ['store', 'Store keeper'],
  ['crew_lead', 'Crew lead'], ['catering', 'Catering lead'], ['accountant', 'Accountant']
];
const CREW_ROLES = ['crew', 'driver', 'decorator', 'sound operator', 'cook', 'waiter'];

export default function Staff() {
  const me = getSession()?.user;
  const [users, setUsers] = useState([]);
  const [crew, setCrew] = useState([]);
  const [msg, setMsg] = useState('');
  const [nu, setNu] = useState({ name: '', phone: '', role: 'booking', password: '' });
  const [nc, setNc] = useState({ name: '', phone: '', role: 'crew', dailyRate: 800 });
  const [reset, setReset] = useState({});

  const load = useCallback(() => {
    api('/users').then(setUsers).catch((e) => setMsg(e.message));
    api('/staff?all=1').then(setCrew);
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, ok) => {
    setMsg('');
    try { await fn(); setMsg(ok); load(); } catch (e) { setMsg(e.message); }
  };
  const patchUser = (u, body, ok) => act(() => api(`/users/${u._id}`, { method: 'PATCH', body }), ok);
  const patchCrew = (c, body, ok) => act(() => api(`/staff/${c._id}`, { method: 'PATCH', body }), ok);

  if (me?.role !== 'owner') return <p className="mute">Only the owner can manage staff.</p>;
  const activeCrew = crew.filter((c) => c.active).length;

  return (
    <>
      <div className="head"><h2>{users.filter((u) => u.active).length} staff logins, {activeCrew} crew on the list</h2></div>
      {msg && <p className="mute" role="status">{msg}</p>}
      <div className="row g2" style={{ marginTop: 14 }}>
        <section className="card">
          <h3>Logins</h3>
          <p className="mute" style={{ marginTop: -6 }}>People who sign in. Each role sees only what it needs.</p>
          <div className="scroll"><table className="stack"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>New password</th></tr></thead><tbody>
            {users.map((u) => (
              <tr key={u._id}>
                <td>{u.name}<div className="mute">{u.phone}</div></td>
                <td><select aria-label={`Role for ${u.name}`} value={u.role} onChange={(e) => patchUser(u, { role: e.target.value }, `${u.name} is now ${e.target.value}.`)}>
                  {ROLES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td>
                <td><button className="btn sm" onClick={() => patchUser(u, { active: !u.active }, `${u.name} ${u.active ? 'switched off' : 'switched on'}.`)}>{u.active ? 'Active' : 'Switched off'}</button></td>
                <td style={{ display: 'flex', gap: 6 }}>
                  <input type="password" aria-label={`New password for ${u.name}`} placeholder="8+ characters" value={reset[u._id] || ''} onChange={(e) => setReset({ ...reset, [u._id]: e.target.value })} />
                  <button className="btn sm" disabled={!reset[u._id]} onClick={() => { patchUser(u, { password: reset[u._id] }, `Password changed for ${u.name}.`); setReset({ ...reset, [u._id]: '' }); }}>Set</button>
                </td>
              </tr>
            ))}
          </tbody></table></div>
          <h3 style={{ marginTop: 16 }}>Add a login</h3>
          <form className="form" onSubmit={(e) => { e.preventDefault(); act(() => api('/users', { method: 'POST', body: nu }), `Login created for ${nu.name}.`).then(() => setNu({ name: '', phone: '', role: 'booking', password: '' })); }}>
            <div><label htmlFor="nu-name">Name</label><input id="nu-name" required value={nu.name} onChange={(e) => setNu({ ...nu, name: e.target.value })} /></div>
            <div><label htmlFor="nu-phone">Phone (used to sign in)</label><input id="nu-phone" required inputMode="tel" value={nu.phone} onChange={(e) => setNu({ ...nu, phone: e.target.value })} /></div>
            <div><label htmlFor="nu-role">Role</label><select id="nu-role" value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value })}>{ROLES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
            <div><label htmlFor="nu-pw">First password</label><input id="nu-pw" type="password" required minLength={8} value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} /></div>
            <div style={{ alignSelf: 'end' }}><button className="btn pri" style={{ width: '100%' }}>Add login</button></div>
          </form>
        </section>

        <section className="card">
          <h3>Crew</h3>
          <p className="mute" style={{ marginTop: -6 }}>Field staff and casuals you assign to jobs. They don't need a login.</p>
          <div className="scroll"><table className="stack"><thead><tr><th>Name</th><th>Role</th><th className="n">Daily rate (KES)</th><th>Status</th></tr></thead><tbody>
            {crew.map((c) => (
              <tr key={c._id} style={{ opacity: c.active ? 1 : 0.55 }}>
                <td>{c.name}<div className="mute">{c.phone}</div></td>
                <td>{c.role}</td>
                <td className="n"><input type="number" min="0" aria-label={`Daily rate for ${c.name}`} style={{ width: '7em', textAlign: 'right' }} defaultValue={c.dailyRate}
                  onBlur={(e) => +e.target.value !== c.dailyRate && patchCrew(c, { dailyRate: Math.max(0, +e.target.value || 0) }, `Rate updated for ${c.name}.`)} /></td>
                <td><button className="btn sm" onClick={() => patchCrew(c, { active: !c.active }, `${c.name} ${c.active ? 'removed from' : 'back on'} the list.`)}>{c.active ? 'On the list' : 'Off the list'}</button></td>
              </tr>
            ))}
            {!crew.length && <tr><td colSpan="4" className="mute">No crew yet. Add your field team below.</td></tr>}
          </tbody></table></div>
          <h3 style={{ marginTop: 16 }}>Add crew</h3>
          <form className="form" onSubmit={(e) => { e.preventDefault(); act(() => api('/staff', { method: 'POST', body: nc }), `${nc.name} added to crew.`).then(() => setNc({ name: '', phone: '', role: 'crew', dailyRate: 800 })); }}>
            <div><label htmlFor="nc-name">Name</label><input id="nc-name" required value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} /></div>
            <div><label htmlFor="nc-phone">Phone</label><input id="nc-phone" inputMode="tel" value={nc.phone} onChange={(e) => setNc({ ...nc, phone: e.target.value })} /></div>
            <div><label htmlFor="nc-role">Role</label><select id="nc-role" value={nc.role} onChange={(e) => setNc({ ...nc, role: e.target.value })}>{CREW_ROLES.map((r) => <option key={r}>{r}</option>)}</select></div>
            <div><label htmlFor="nc-rate">Daily rate (KES)</label><input id="nc-rate" type="number" min="0" value={nc.dailyRate} onChange={(e) => setNc({ ...nc, dailyRate: Math.max(0, +e.target.value || 0) })} /></div>
            <div style={{ alignSelf: 'end' }}><button className="btn pri" style={{ width: '100%' }}>Add crew</button></div>
          </form>
        </section>
      </div>
    </>
  );
}
