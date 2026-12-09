import { useCallback, useEffect, useState } from 'react';
import { api, getSession } from '../api.js';
import { photoUrl, uploadPhoto } from '../photo.js';

export default function WebsiteAdmin() {
  const owner = getSession()?.user?.role === 'owner';
  const [photos, setPhotos] = useState([]);
  const [packs, setPacks] = useState([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(() => {
    api('/photos').then(setPhotos).catch((e) => setMsg(e.message));
    api('/packages?all=1').then(setPacks).catch((e) => setMsg(e.message));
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
        <h3>Packages on the website</h3>
        <div className="scroll"><table className="stack cat"><thead><tr><th>Photo</th><th>Package</th><th>Includes</th><th>Show</th></tr></thead><tbody>
          {packs.map((p) => (
            <tr key={p._id}>
              <td><label className="thumb">{p.photo ? <img src={photoUrl(p.photo)} alt="" /> : <span>+ Photo</span>}<input type="file" accept="image/*" onChange={(e) => packPhoto(p, e)} aria-label={`Photo for ${p.name}`} /></label></td>
              <td>
                <input aria-label="Package name" defaultValue={p.name} onBlur={(e) => e.target.value.trim() && e.target.value !== p.name && patchPack(p, { name: e.target.value.trim() }, 'Name saved.')} />
                <input aria-label={`Description for ${p.name}`} placeholder="One line for clients, e.g. Everything for a 300-guest aroos" defaultValue={p.description || ''} maxLength={400} style={{ marginTop: 6, fontSize: 14, minHeight: 36 }} onBlur={(e) => e.target.value !== (p.description || '') && patchPack(p, { description: e.target.value }, 'Description saved.')} />
              </td>
              <td className="mute" style={{ fontSize: 14 }}>{p.items.filter((x) => x.item).map((x) => `${x.perGuest ? 'per guest' : x.qty + ' x'} ${x.item.name}`).join(', ')}</td>
              <td><label style={{ display: 'flex', gap: 6, alignItems: 'center', margin: 0, color: 'var(--ink)' }}><input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={p.showOnline !== false} onChange={(e) => patchPack(p, { showOnline: e.target.checked }, `${p.name} ${e.target.checked ? 'shown' : 'hidden'}.`)} />Show</label></td>
            </tr>
          ))}
        </tbody></table></div>
      </section>
    </>
  );
}
