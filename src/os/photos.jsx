import { useMemo, useState } from 'react';
import { Link2, Unlink, Star, Download, Upload } from 'lucide-react';
import { api, asset, small } from '../lib/api.js';
import { useData, Drawer, Empty, Field, Badge } from './ui.jsx';

export const PHOTO_CATS = { wedding: 'Wedding', engagement: 'Engagement', fatiha: 'Fatiha', 'katb-ketab': 'Katb Ketab', uploads: 'Uploaded', banners: 'Banners', pages: 'Pages' };
const SOURCES = { wedding: 'Catalogue', engagement: 'Catalogue', fatiha: 'Catalogue', 'katb-ketab': 'Catalogue', upload: 'Uploaded from the OS' };


/* ------------------------------------------------------------------ Uploading photos from a phone or computer */
// Each photo is shrunk in the browser to three WebP sizes (1600, 960 and 480 px wide) before it is sent.
async function toWebp(file) {
  const bmp = await createImageBitmap(file).catch(() => null);
  let img = bmp;
  if (!img) { img = new Image(); img.src = URL.createObjectURL(file); await img.decode(); }
  const W = img.width, H = img.height;
  const out = async max => {
    const k = Math.min(1, max / Math.max(W, H));
    const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.84, 0.74, 0.62]) { const d = c.toDataURL('image/webp', q); if (d.startsWith('data:image/webp') && d.length < 1.8e6) return d; }
    throw new Error('This photo is too large.');
  };
  const full = await out(1600);
  return { full, w960: await out(960), w480: await out(480), width: W, height: H };
}

export async function uploadPhotos(files, category = 'uploads', onEach) {
  const done = [];
  for (const f of files) {
    if (!/^image\//.test(f.type)) continue;
    const parts = await toWebp(f);
    const m = await api('/admin/media/upload', { method: 'POST', body: { ...parts, category, name: f.name } });
    done.push(m); onEach?.(m, done.length);
  }
  return done;
}

export function UploadButton({ category = 'uploads', onDone, notify, label = 'Upload photos', className = 'os-btn' }) {
  const [busy, setBusy] = useState('');
  const pick = async e => {
    const files = [...e.target.files]; e.target.value = '';
    if (!files.length) return;
    try { setBusy(`0/${files.length}`); const list = await uploadPhotos(files, category, (_, n) => setBusy(`${n}/${files.length}`)); notify?.(list.length === 1 ? 'Photo uploaded' : `${list.length} photos uploaded`); onDone?.(list); }
    catch (err) { notify?.(err.message, 'err'); }
    finally { setBusy(''); }
  };
  return (
    <label className={`${className} os-upload ${busy ? 'busy' : ''}`}>
      <Upload size={14} /> {busy ? `Uploading ${busy}` : label}
      <input type="file" accept="image/*" multiple hidden disabled={!!busy} onChange={pick} />
    </label>
  );
}

/* ------------------------------------------------------------------ Photo library */
export function Photos({ notify }) {
  const [data, reload] = useData('/admin/media');
  const [cat, setCat] = useState('all');
  const [src, setSrc] = useState('all');
  const [link, setLink] = useState('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const [limit, setLimit] = useState(120);

  const counts = useMemo(() => {
    const c = { all: 0 };
    for (const m of data?.media || []) { c[m.category] = (c[m.category] || 0) + 1; c.all++; }
    return c;
  }, [data]);
  if (!data) return <div className="os-loading" />;

  const s = q.trim().toLowerCase();
  const list = data.media.filter(m => (cat === 'all' || m.category === cat) && (src === 'all' || m.folder === src)
    && (link === 'all' || (link === 'linked' ? m.links.length : !m.links.length))
    && (!s || (m.file || m.note || '').toLowerCase().includes(s) || m.id.toLowerCase().includes(s) || m.links.some(l => `${l.sku} ${l.name}`.toLowerCase().includes(s))));
  const current = open && data.media.find(m => m.id === open);
  const linked = data.media.filter(m => m.links.length).length;

  return (
    <>
      <div className="os-head">
        <div><h1>Photo library</h1><p className="os-muted">{data.media.length} photos on the studio backdrop. Photos from the studio shoot are added here and linked to each product. {linked} are on products, {data.media.length - linked} are ready to use.</p></div>
        <UploadButton category={cat === 'all' ? 'uploads' : cat} notify={notify} onDone={list => { reload(); if (list.length === 1) setOpen(list[0].id); }} />
      </div>
      <div className="os-tabs">
        {['all', ...Object.keys(PHOTO_CATS)].filter(k => counts[k]).map(k => (
          <button key={k} className={cat === k ? 'on' : ''} onClick={() => { setCat(k); setLimit(120); }}>{k === 'all' ? 'All' : PHOTO_CATS[k]} <em>{counts[k]}</em></button>
        ))}
      </div>
      <div className="os-filters">
        <input className="os-input" value={q} onChange={e => setQ(e.target.value)} placeholder="Search file name, photo number or product" />
        <select className="os-input" value={src} onChange={e => setSrc(e.target.value)}><option value="all">All shoots</option>{Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <div className="os-seg">{[['all', 'All'], ['linked', 'On a product'], ['free', 'Not used yet']].map(([k, v]) => <button key={k} className={link === k ? 'on' : ''} onClick={() => setLink(k)}>{v}</button>)}</div>
        <span className="os-muted os-small">{list.length} shown</span>
      </div>
      <div className="os-photos">
        {list.slice(0, limit).map(m => (
          <button key={m.id} className="os-photo" onClick={() => setOpen(m.id)}>
            <img src={small(m.src)} alt="" loading="lazy" decoding="async" />
            <span className="os-photo-meta"><b>{m.id}</b>{m.links.length ? <em>{m.links[0].sku}{m.links.length > 1 ? ` +${m.links.length - 1}` : ''}</em> : <i>Free</i>}</span>
          </button>
        ))}
      </div>
      {!list.length && <Empty>No photos match these filters.</Empty>}
      {list.length > limit && <div className="os-more"><button className="os-btn os-btn-ghost" onClick={() => setLimit(limit + 120)}>Show more ({list.length - limit} left)</button></div>}
      {current && <PhotoDrawer m={current} products={data.products} close={() => setOpen(null)} notify={notify} reload={reload} />}
    </>
  );
}

function PhotoDrawer({ m, products, close, notify, reload }) {
  const guess = products.find(p => p.category === m.category) || products[0];
  const [sku, setSku] = useState(m.links[0]?.sku || guess?.sku || '');
  const prod = products.find(p => p.sku === sku);
  const [color, setColor] = useState(m.links[0]?.color || prod?.colors[0]?.code || '');
  const [busy, setBusy] = useState(false);
  const act = async (action, body) => {
    setBusy(true);
    try { await api(`/admin/media/${m.id}/${action}`, { method: 'POST', body }); notify(action === 'link' ? 'Photo added to the product' : action === 'unlink' ? 'Photo removed from the product' : 'Set as the main photo'); await reload(); }
    catch (e) { notify(e.message, 'err'); }
    setBusy(false);
  };
  const setCategory = async category => {
    try { await api(`/admin/media/${m.id}`, { method: 'PUT', body: { category } }); notify(`Moved to ${PHOTO_CATS[category]}`); reload(); }
    catch (e) { notify(e.message, 'err'); }
  };
  const sorted = [...products].sort((a, b) => (a.category === m.category ? -1 : 0) - (b.category === m.category ? -1 : 0) || a.name.localeCompare(b.name));
  return (
    <Drawer wide title={m.id} sub={`${SOURCES[m.folder] || ''} · ${m.file || m.note || m.id}`} onClose={close}
      actions={<a className="os-btn os-btn-ghost" href={asset(m.src)} download={`${m.file || m.id}.webp`}><Download size={14} /> Download</a>}>
      <div className="os-photo-big"><img src={asset(m.src)} alt="" /></div>
      <Field label="Type"><select className="os-input" value={m.category} onChange={e => setCategory(e.target.value)}>{Object.entries(PHOTO_CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      <div className="os-block">
        <h4>On these products</h4>
        {m.links.length ? (
          <ul className="os-list">
            {m.links.map(l => (
              <li key={`${l.sku}${l.color}`}>
                <div><b><a href={`#/os/products/${l.sku}`}>{l.sku} · {l.name}</a></b><small>{l.colorName}</small></div>
                <span className="os-row">
                  <button className="os-btn os-btn-ghost os-btn-sm" disabled={busy} onClick={() => act('cover', { sku: l.sku, color: l.color })}><Star size={13} /> Main photo</button>
                  <button className="os-btn os-btn-ghost os-btn-sm" disabled={busy} onClick={() => act('unlink', { sku: l.sku, color: l.color })}><Unlink size={13} /> Remove</button>
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="os-muted">Not on any product yet. It can be added to one below.</p>}
      </div>
      <div className="os-block">
        <h4>Add to a product</h4>
        <div className="os-grid2">
          <Field label="Product"><select className="os-input" value={sku} onChange={e => { setSku(e.target.value); setColor(products.find(p => p.sku === e.target.value)?.colors[0]?.code || ''); }}>
            {sorted.map(p => <option key={p.sku} value={p.sku}>{p.sku} · {p.name}</option>)}
          </select></Field>
          <Field label="Colour"><select className="os-input" value={color} onChange={e => setColor(e.target.value)}>
            {prod?.colors.map(c => <option key={c.code} value={c.code}>{c.name} ({c.count} photos)</option>)}
          </select></Field>
        </div>
        <button className="os-btn" disabled={busy || !sku || !color || m.links.some(l => l.sku === sku && l.color === color)} onClick={() => act('link', { sku, color })}><Link2 size={14} /> Add photo</button>
        {m.links.some(l => l.sku === sku && l.color === color) && <Badge tone="green">Already on this colour</Badge>}
      </div>
    </Drawer>
  );
}

/* ------------------------------------------------------------------ Picker used by product and banner editors */
export function PhotoPicker({ selected = [], onToggle, single, initialCat = 'all', uploadTo }) {
  const [data, reload] = useData('/admin/media');
  const [cat, setCat] = useState(initialCat);
  const [free, setFree] = useState(false);
  if (!data) return <div className="os-loading" />;
  const list = data.media.filter(m => (cat === 'all' || m.category === cat) && (!free || !m.links.length));
  return (
    <>
      <div className="os-filters">
        <select className="os-input" value={cat} onChange={e => setCat(e.target.value)}><option value="all">All types</option>{Object.entries(PHOTO_CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <label className="os-check"><input type="checkbox" checked={free} onChange={e => setFree(e.target.checked)} /> Only photos not used yet</label>
        <UploadButton className="os-btn os-btn-ghost" label="Upload new" category={uploadTo || (cat === 'all' ? 'uploads' : cat)} onDone={list => { reload(); if (single) { if (list[0]) onToggle(list[0].src, false); } else list.forEach(m => onToggle(m.src, false)); }} />
      </div>
      <div className="os-library">{list.map(m => {
        const on = selected.includes(m.src);
        return <button key={m.id} type="button" className={on ? 'on' : ''} title={m.id} onClick={() => onToggle(m.src, on)}><span className="os-thumb" style={{ width: '100%', aspectRatio: '1', height: 'auto', background: '#fff' }}><img src={small(m.src)} alt="" loading="lazy" decoding="async" /></span></button>;
      })}</div>
      {single && <p className="os-muted os-small">Pick one photo.</p>}
    </>
  );
}
