import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, getSession, kes } from '../api.js';
import { photoUrl, uploadPhoto } from '../photo.js';

const NUM = ['price', 'qtyOwned', 'replacementCost', 'minLevel'];
const BLANK = { category: 'Tents', name: '', unit: '', price: '', qtyOwned: 0, replacementCost: 0, perGuest: false };

export default function Catalogue() {
  const role = getSession()?.user?.role;
  const owner = role === 'owner';
  const [items, setItems] = useState([]);
  const [edits, setEdits] = useState({}); // id -> changed fields
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const [nw, setNw] = useState(BLANK);

  const load = useCallback(() => api('/items?all=1').then(setItems).catch((e) => setMsg(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const ORDER = ['Tents', 'Chairs', 'Tables', 'Sound', 'Screens', 'Stage', 'Decoration', 'Power', 'Catering'];
  const rank = (c) => (ORDER.includes(c) ? ORDER.indexOf(c) : ORDER.length);
  const cats = useMemo(() => [...new Set(items.map((i) => i.category))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)), [items]);
  const shown = items.filter((i) => (showHidden || i.active) && (!q || `${i.name} ${i.category}`.toLowerCase().includes(q.toLowerCase())));
  const val = (i, k) => (edits[i._id] && k in edits[i._id] ? edits[i._id][k] : i[k]);
  const change = (i, k, v) => setEdits((e) => ({ ...e, [i._id]: { ...e[i._id], [k]: NUM.includes(k) ? (v === '' ? '' : Math.max(0, +v)) : v } }));
  const dirty = Object.keys(edits).filter((id) => Object.keys(edits[id] || {}).length);

  async function saveRow(i) {
    const body = { ...edits[i._id] };
    if (NUM.some((k) => body[k] === '')) return setMsg('Fill in every number before saving.');
    try {
      const r = await api(`/items/${i._id}`, { method: 'PATCH', body });
      setEdits((e) => { const n = { ...e }; delete n[i._id]; return n; });
      setItems((list) => list.map((x) => (x._id === i._id ? r.item : x)));
      setMsg(r.warning ? `Saved ${r.item.name}. Note: ${r.warning}` : `Saved ${r.item.name}.`);
    } catch (e) { setMsg(e.message); }
  }
  async function saveAll() {
    for (const id of dirty) await saveRow(items.find((x) => x._id === id));
  }
  async function add(e) {
    e.preventDefault();
    try {
      const it = await api('/items', { method: 'POST', body: { ...nw, price: +nw.price } });
      setItems((l) => [...l, it]);
      setNw({ ...BLANK, category: nw.category });
      setMsg(`Added ${it.name}. It's now available in quotes.`);
    } catch (x) { setMsg(x.message); }
  }

  if (!['owner', 'store'].includes(role)) return <p className="mute">Only the owner and store keeper can change the catalogue.</p>;
  const low = items.filter((i) => i.active && !i.perGuest && i.minLevel > 0 && i.qtyOwned < i.minLevel);

  return (
    <>
      <div className="head">
        <h2>Prices and stock: {items.filter((i) => i.active).length} items on offer{low.length ? `, ${low.length} below minimum` : ''}</h2>
        {dirty.length > 0 && <button className="btn pri" onClick={saveAll}>Save {dirty.length} change{dirty.length > 1 ? 's' : ''}</button>}
      </div>
      <p className="mute">
        {owner ? 'Change any figure and press Save on that row. New prices apply to new quotes; quotes already sent keep their prices.' : 'You can update quantities owned and minimum levels. Prices are set by the owner.'}
      </p>
      {msg && <p role="status" className={msg.includes('Note:') ? 'warnbox' : 'mute'}>{msg}</p>}
      <div className="chips" style={{ alignItems: 'end' }}>
        <div style={{ width: 'min(100%,280px)' }}><label htmlFor="cq">Search</label><input id="cq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. tent, chair, TV" /></div>
        {owner && <label style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--ink)', fontSize: 15 }}><input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} />Show hidden items</label>}
      </div>

      {cats.filter((c) => shown.some((i) => i.category === c)).map((c) => (
        <section key={c} className="card" style={{ marginTop: 14 }}>
          <h3>{c}</h3>
          <div className="scroll"><table className="stack cat"><thead><tr>
            <th>Item</th><th className="n">Price (KES)</th><th>Per</th><th className="n">Owned</th><th className="n">Min level</th><th className="n">Replacement (KES)</th>{owner && <th>Website</th>}<th></th>
          </tr></thead><tbody>
            {shown.filter((i) => i.category === c).map((i) => {
              const d = edits[i._id] && Object.keys(edits[i._id]).length;
              const lowRow = !i.perGuest && i.minLevel > 0 && val(i, 'qtyOwned') < val(i, 'minLevel');
              const numIn = (k, label, ok = true) => ok
                ? <input type="number" min="0" aria-label={`${label} for ${i.name}`} style={{ width: '7.5em', textAlign: 'right' }} value={val(i, k)} onChange={(e) => change(i, k, e.target.value)} />
                : <span>{k === 'price' || k === 'replacementCost' ? kes(i[k]) : i[k]}</span>;
              return (
                <tr key={i._id} style={{ opacity: i.active ? 1 : 0.55 }}>
                  <td>{owner ? <input aria-label="Item name" value={val(i, 'name')} onChange={(e) => change(i, 'name', e.target.value)} /> : i.name}
                    {owner && <input aria-label={`Website description for ${i.name}`} placeholder="Short description for the website" style={{ marginTop: 6, fontSize: 14, minHeight: 36 }} value={val(i, 'description') || ''} maxLength={400} onChange={(e) => change(i, 'description', e.target.value)} />}
                    {lowRow && <div className="no" style={{ fontSize: 13 }}>Below minimum level</div>}</td>
                  <td className="n">{numIn('price', 'Price', owner)}</td>
                  <td>{i.unit}{i.perGuest ? ' (no stock limit)' : ''}</td>
                  <td className="n">{i.perGuest ? '-' : numIn('qtyOwned', 'Quantity owned')}</td>
                  <td className="n">{i.perGuest ? '-' : numIn('minLevel', 'Minimum level')}</td>
                  <td className="n">{i.perGuest ? '-' : numIn('replacementCost', 'Replacement cost', owner)}</td>
                  {owner && <td><OnlineCell item={i} onSaved={(it, m) => { setItems((l) => l.map((x) => (x._id === it._id ? it : x))); setMsg(m); }} onError={setMsg} /></td>}
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {d ? <button className="btn sm pri" onClick={() => saveRow(i)}>Save</button>
                      : owner && <button className="btn sm" onClick={async () => { try { const r = await api(`/items/${i._id}`, { method: 'PATCH', body: { active: !i.active } }); setItems((l) => l.map((x) => (x._id === i._id ? r.item : x))); setMsg(`${i.name} ${i.active ? 'hidden from quotes' : 'back in quotes'}.`); } catch (e) { setMsg(e.message); } }}>{i.active ? 'Hide' : 'Show'}</button>}
                  </td>
                </tr>
              );
            })}
          </tbody></table></div>
        </section>
      ))}

      {owner && (
        <section className="card" style={{ marginTop: 14 }}>
          <h3>Add an item</h3>
          <form className="form" onSubmit={add}>
            <div><label htmlFor="n-cat">Category</label><input id="n-cat" list="cat-list" required value={nw.category} onChange={(e) => setNw({ ...nw, category: e.target.value, perGuest: e.target.value === 'Catering' })} />
              <datalist id="cat-list">{cats.map((c) => <option key={c} value={c} />)}</datalist></div>
            <div><label htmlFor="n-name">Name</label><input id="n-name" required value={nw.name} onChange={(e) => setNw({ ...nw, name: e.target.value })} placeholder="e.g. Stretch tent 10 x 15 m" /></div>
            <div><label htmlFor="n-unit">Priced per</label><input id="n-unit" required value={nw.unit} onChange={(e) => setNw({ ...nw, unit: e.target.value })} placeholder="tent, chair, set, guest" /></div>
            <div><label htmlFor="n-price">Price (KES)</label><input id="n-price" type="number" min="0" required value={nw.price} onChange={(e) => setNw({ ...nw, price: e.target.value })} /></div>
            {!nw.perGuest && <div><label htmlFor="n-qty">Quantity owned</label><input id="n-qty" type="number" min="0" value={nw.qtyOwned} onChange={(e) => setNw({ ...nw, qtyOwned: Math.max(0, +e.target.value || 0) })} /></div>}
            {!nw.perGuest && <div><label htmlFor="n-rep">Replacement cost (KES)</label><input id="n-rep" type="number" min="0" value={nw.replacementCost} onChange={(e) => setNw({ ...nw, replacementCost: Math.max(0, +e.target.value || 0) })} /></div>}
            <div style={{ alignSelf: 'end' }}><label style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--ink)', marginBottom: 12 }}><input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={nw.perGuest} onChange={(e) => setNw({ ...nw, perGuest: e.target.checked })} />Charged per guest (catering)</label></div>
            <div style={{ alignSelf: 'end' }}><button className="btn pri" style={{ width: '100%' }}>Add item</button></div>
          </form>
        </section>
      )}
    </>
  );
}

// Photo + "show on website" switch for one item.
function OnlineCell({ item, onSaved, onError }) {
  const [busy, setBusy] = useState(false);
  const patch = async (body, m) => { const r = await api(`/items/${item._id}`, { method: 'PATCH', body }); onSaved(r.item, m); };
  async function pick(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    try { const p = await uploadPhoto(f, { caption: item.name }); await patch({ photo: p._id }, `Photo added to ${item.name}.`); }
    catch (x) { onError(x.message); } finally { setBusy(false); }
  }
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <label className="thumb" title={item.photo ? 'Change photo' : 'Add photo'}>
        {item.photo ? <img src={photoUrl(item.photo)} alt="" /> : <span>{busy ? '…' : '+ Photo'}</span>}
        <input type="file" accept="image/*" onChange={pick} aria-label={`Photo for ${item.name}`} />
      </label>
      <label style={{ display: 'flex', gap: 6, alignItems: 'center', margin: 0, color: 'var(--ink)', fontSize: 14 }}>
        <input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={item.showOnline !== false}
          onChange={(e) => patch({ showOnline: e.target.checked }, `${item.name} ${e.target.checked ? 'shown on' : 'hidden from'} the website.`).catch((x) => onError(x.message))} />Show
      </label>
    </div>
  );
}
