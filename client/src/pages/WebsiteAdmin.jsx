import { useCallback, useEffect, useState } from 'react';
import { api, getSession } from '../api.js';
import { photoUrl, uploadPhoto } from '../photo.js';

export default function WebsiteAdmin() {
  const owner = getSession()?.user?.role === 'owner';
  const [photos, setPhotos] = useState([]);
  const [packs, setPacks] = useState([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null); // package id being edited, or 'new'

  const load = useCallback(() => {
    api('/photos').then(setPhotos).catch((e) => setMsg(e.message));
    api('/packages?all=1').then(setPacks).catch((e) => setMsg(e.message));
    api('/items?all=1').then(setItems).catch(() => {});
  }, []);
  useEffect(() => { if (owner) load(); }, [owner, load]);
  if (!owner) return <p className="mute">Only the owner can change the website.</p>;

  const gallery = photos.filter((p) => p.gallery);

  async function addGallery(e) {
    const files = [...(e.target.files || [])].slice(0, 12);
    e.target.value = '';
    if (!files.length) return;
    setMsg('');
    let done = 0;
    for (const f of files) {
      setBusy(`Uploading ${done + 1} of ${files.length}…`);
      try { await uploadPhoto(f, { gallery: true }); done++; } catch (x) { setMsg(x.message); }
    }
    setBusy('');
    if (done) setMsg(`${done} photo${done > 1 ? 's' : ''} added to the gallery.`);
    load();
  }
  const patchPhoto = (p, body, m) => api(`/photos/${p._id}`, { method: 'PATCH', body }).then(() => { setMsg(m); load(); }).catch((e) => setMsg(e.message));
  const removePhoto = (p) => api(`/photos/${p._id}`, { method: 'DELETE' }).then(() => { setMsg('Photo removed.'); load(); }).catch((e) => setMsg(e.message));
  const patchPack = (p, body, m) => api(`/packages/${p._id}`, { method: 'PATCH', body }).then(() => { setMsg(m); load(); }).catch((e) => setMsg(e.message));
  async function packPhoto(p, e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { const ph = await uploadPhoto(f, { caption: p.name }); await patchPack(p, { photo: ph._id }, `Photo added to ${p.name}.`); } catch (x) { setMsg(x.message); }
  }

  return (
    <>
      <div className="head">
        <h2>Website: {gallery.length} gallery photo{gallery.length === 1 ? '' : 's'}, {packs.filter((p) => p.showOnline !== false && p.active).length} packages shown</h2>
        <a className="btn" href="/" target="_blank" rel="noopener">Open the website</a>
      </div>
      <p className="mute">Prices never show on the website; clients send a request and you call them with a quote. Item photos and which items show online are set on Prices &amp; stock.</p>
      {(msg || busy) && <p role="status" className="mute">{busy || msg}</p>}

      <section className="card" style={{ marginTop: 14 }}>
        <div className="head"><h3>Gallery photos</h3>
          <label className="btn pri" style={{ position: 'relative' }}>Add photos<input type="file" accept="image/*" multiple onChange={addGallery} style={{ position: 'absolute', inset: 0, opacity: 0 }} aria-label="Add gallery photos" /></label></div>
        <p className="mute" style={{ marginTop: 4 }}>Best: real setups (tents, aroos stage, tables), landscape, in daylight. Save them from your phone or TikTok and upload here. If a photographer took them, ask first and add their name as credit. The first photo is the big picture at the top of the home page.</p>
        {gallery.length ? (
          <div className="gal">
            {gallery.map((p, i) => (
              <figure key={p._id}>
                <img src={photoUrl(p._id)} alt={p.caption || 'Gallery photo'} loading="lazy" />
                <figcaption>
                  <input aria-label="Caption" placeholder="Caption, e.g. Aroos stage, Bulla Iftin" defaultValue={p.caption || ''} maxLength={140} onBlur={(e) => e.target.value !== (p.caption || '') && patchPhoto(p, { caption: e.target.value }, 'Caption saved.')} style={{ fontSize: 14, minHeight: 36 }} />
                  <input aria-label="Photo credit" placeholder="Credit (optional)" defaultValue={p.credit || ''} maxLength={80} onBlur={(e) => e.target.value !== (p.credit || '') && patchPhoto(p, { credit: e.target.value }, 'Credit saved.')} style={{ fontSize: 14, minHeight: 36 }} />
                  <div className="chips" style={{ margin: 0 }}>
                    {i > 0 && <button className="btn sm" onClick={() => patchPhoto(p, { order: (gallery[0].order || 0) - 1 }, 'Moved to the top.')}>Make main</button>}
                    {i === 0 && <span className="pill">Main photo</span>}
                    <button className="btn sm" onClick={() => removePhoto(p)}>Remove</button>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : <p className="mute">No photos yet. The website shows a drawn picture until you add some.</p>}
      </section>

      <section className="card" style={{ marginTop: 14 }}>
        <div className="head"><h3>Packages</h3><button className="btn pri" onClick={() => setEditing('new')}>New package</button></div>
        <p className="mute" style={{ marginTop: 4 }}>Packages are used in the quote builder and, when shown, on the website. A new package starts hidden from the website.</p>
        {editing === 'new' && <PackageEditor items={items} onCancel={() => setEditing(null)} onSaved={(m) => { setEditing(null); setMsg(m); load(); }} />}
        <div className="scroll"><table className="stack cat"><thead><tr><th>Photo</th><th>Package</th><th>Includes</th><th>Show</th></tr></thead><tbody>
          {packs.map((p) => (
            <tr key={p._id}>
              <td><label className="thumb">{p.photo ? <img src={photoUrl(p.photo)} alt="" /> : <span>+ Photo</span>}<input type="file" accept="image/*" onChange={(e) => packPhoto(p, e)} aria-label={`Photo for ${p.name}`} /></label></td>
              <td>
                <input aria-label="Package name" defaultValue={p.name} onBlur={(e) => e.target.value.trim() && e.target.value !== p.name && patchPack(p, { name: e.target.value.trim() }, 'Name saved.')} />
                <input aria-label={`Description for ${p.name}`} placeholder="One line for clients, e.g. Everything for a 300-guest aroos" defaultValue={p.description || ''} maxLength={400} style={{ marginTop: 6, fontSize: 14, minHeight: 36 }} onBlur={(e) => e.target.value !== (p.description || '') && patchPack(p, { description: e.target.value }, 'Description saved.')} />
              </td>
              <td className="mute" style={{ fontSize: 14 }}>
                {editing === p._id
                  ? <PackageEditor pack={p} items={items} onCancel={() => setEditing(null)} onSaved={(m) => { setEditing(null); setMsg(m); load(); }} />
                  : <>{p.items.filter((x) => x.item).map((x) => `${x.perGuest ? `${x.qty > 1 ? x.qty + ' ' : ''}per guest` : x.qty + ' x'} ${x.item.name}`).join(', ')}<div><button className="btn sm" style={{ marginTop: 6 }} onClick={() => setEditing(p._id)}>Edit contents</button></div></>}
              </td>
              <td><label style={{ display: 'flex', gap: 6, alignItems: 'center', margin: 0, color: 'var(--ink)' }}><input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={p.showOnline !== false} onChange={(e) => patchPack(p, { showOnline: e.target.checked }, `${p.name} ${e.target.checked ? 'shown' : 'hidden'}.`)} />Show</label></td>
            </tr>
          ))}
        </tbody></table></div>
      </section>
    </>
  );
}

// Edit which items a package holds. "Per guest" multiplies the quantity by the number of guests (chairs, meals).
function PackageEditor({ pack, items, onCancel, onSaved }) {
  const [name, setName] = useState(pack?.name || '');
  const [rows, setRows] = useState(() => (pack?.items || []).filter((x) => x.item).map((x) => ({ item: x.item._id, qty: x.qty, perGuest: Boolean(x.perGuest) })));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const byId = Object.fromEntries(items.map((i) => [i._id, i]));
  const cats = [...new Set(items.filter((i) => i.active).map((i) => i.category))];
  const upd = (i, patch) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  function add(id) {
    if (!id) return;
    if (rows.some((r) => r.item === id)) return setErr('That item is already in the package. Change its quantity instead.');
    setErr('');
    setRows((r) => [...r, { item: id, qty: 1, perGuest: Boolean(byId[id]?.perGuest) }]);
  }
  async function save() {
    setBusy(true); setErr('');
    try {
      if (pack) await api(`/packages/${pack._id}`, { method: 'PATCH', body: { items: rows } });
      else await api('/packages', { method: 'POST', body: { name, items: rows } });
      onSaved(pack ? `${pack.name} updated.` : `${name} created. Turn on Show when it is ready for the website.`);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="pkg-edit">
      {!pack && <div style={{ marginBottom: 8 }}><label htmlFor="pk-name">Package name</label><input id="pk-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Nikah, 150 guests" /></div>}
      {rows.map((r, i) => (
        <div key={r.item} className="pkg-row">
          <span style={{ flex: '1 1 180px', color: 'var(--ink)' }}>{byId[r.item]?.name || 'Removed item'}</span>
          <input type="number" min="1" max="5000" aria-label={`Quantity of ${byId[r.item]?.name}`} value={r.qty} onChange={(e) => upd(i, { qty: Math.max(1, Math.min(5000, +e.target.value || 1)) })} style={{ width: '5.5em', textAlign: 'right' }} />
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', margin: 0, color: 'var(--ink)', fontSize: 14 }}><input type="checkbox" style={{ width: 18, minHeight: 18 }} checked={r.perGuest} onChange={(e) => upd(i, { perGuest: e.target.checked })} />per guest</label>
          <button className="btn sm" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} aria-label={`Remove ${byId[r.item]?.name}`}>Remove</button>
        </div>
      ))}
      {!rows.length && <p style={{ margin: '4px 0' }}>No items yet.</p>}
      <div style={{ marginTop: 8 }}>
        <label htmlFor={`pk-add-${pack?._id || 'new'}`}>Add item</label>
        <select id={`pk-add-${pack?._id || 'new'}`} value="" onChange={(e) => add(e.target.value)}>
          <option value="">Choose…</option>
          {cats.map((c) => <optgroup key={c} label={c}>{items.filter((i) => i.active && i.category === c).map((i) => <option key={i._id} value={i._id}>{i.name}</option>)}</optgroup>)}
        </select>
      </div>
      {err && <p className="no" style={{ fontSize: 14 }}>{err}</p>}
      <div className="chips"><button className="btn sm pri" disabled={busy || (!pack && !name.trim())} onClick={save}>{busy ? 'Saving…' : 'Save package'}</button><button className="btn sm" onClick={onCancel}>Cancel</button></div>
    </div>
  );
}
