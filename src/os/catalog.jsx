import { useMemo, useState } from 'react';
import { Upload, Download, Plus, ArrowLeftRight, SlidersHorizontal, ClipboardList, Send, PackageCheck, Image as ImageIcon, X as XIcon } from 'lucide-react';
import { api, egp, num, dateTime, shortDate, asset, STATIC, small } from '../lib/api.js';
import { PhotoPicker } from './photos.jsx';
import { useData, Badge, Stat, Thumb, Drawer, Empty, Field, Modal, CAT } from './ui.jsx';
import { Recipe } from './studio.jsx';
import { TONES, STYLES } from '../lib/i18n.js';
import { SupplierDrawer } from './suppliers.jsx';
import { ScanButton, useScanGun, findByCode } from './barcode.jsx';

/* ------------------------------------------------------------------ Products */
export function Products({ route, notify }) {
  const [all, reload] = useData('/admin/products');
  const list = all && all.filter(p => !p.custom);
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(route[0] === 'new');
  const [st] = useData('/admin/settings');
  if (!list) return <div className="os-loading" />;
  const cats = Object.fromEntries((st?.categories || []).map(c => [c.id, c.en]));
  const shown = list.filter(p => (cat === 'all' || p.category === cat) && (!q || `${p.name} ${p.nameAr} ${p.sku} ${p.line} ${p.lineAr}`.toLowerCase().includes(q.toLowerCase())));
  const openSku = route[0] === 'new' ? null : route[0];
  return (
    <>
      <div className="os-head"><div><h1>Products</h1><p className="os-muted">{`${list.filter(p => p.status === 'active').length} on the website`}</p></div><button className="os-btn" onClick={() => setCreating(true)}><Plus size={15} /> New product</button></div>
      <div className="os-filters">
        <input className="os-input" placeholder="Search name or SKU" value={q} onChange={e => setQ(e.target.value)} />
        <div className="os-seg">{['all', ...Object.keys(cats)].map(c => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c === 'all' ? 'All' : cats[c]}</button>)}</div>
      </div>
      <div className="os-pgrid">
        {shown.map(p => (
          <a key={p.sku} href={`#/os/products/${p.sku}`} className="os-pcard">
            <div className="os-pcard-img" style={{ background: '#fff' }}>{p.cover ? <img src={small(p.cover)} alt="" loading="lazy" decoding="async" /> : null}</div>
            <div className="os-pcard-body">
              <div className="os-row-between"><b>{p.name}</b><Badge status={p.status} /></div>
              <small>{p.sku} · {cats[p.category] || p.category}</small>
              <div className="os-row-between os-pcard-nums"><span>{egp(p.price)}</span><span>{p.cost ? `Materials ${egp(p.cost)}` : ''}</span><span>{p.sold30} sold / 30d</span></div>
            </div>
          </a>
        ))}
      </div>
      {openSku && <ProductDrawer sku={openSku} notify={notify} onSaved={reload} close={() => { window.location.hash = '#/os/products'; }} />}
      {creating && <NewProduct notify={notify} close={() => setCreating(false)} onSaved={p => { reload(); setCreating(false); window.location.hash = `#/os/products/${p.sku}`; }} />}
    </>
  );
}

const Bouquet = ({ f, set, off, cats }) => (
  <>
    <div className="os-grid2">
      <Field label="Name in Arabic"><input className="os-input" dir="rtl" data-notr disabled={off} value={f.nameAr || ''} onChange={e => set({ nameAr: e.target.value })} /></Field>
      <Field label="Name in English"><input className="os-input" dir="ltr" data-notr disabled={off} value={f.name || ''} onChange={e => set({ name: e.target.value })} /></Field>
      <Field label="Price (EGP)"><input className="os-input" type="number" min="0" disabled={off} value={f.price} onChange={e => set({ price: e.target.value === '' ? '' : +e.target.value })} /></Field>
      <Field label="Occasion"><select className="os-input" disabled={off} value={f.category} onChange={e => set({ category: e.target.value })}>{cats.map(c => <option key={c.id} value={c.id}>{c.en}</option>)}</select></Field>
      <Field label="Shape"><select className="os-input" disabled={off} value={f.style || 'hand'} onChange={e => set({ style: e.target.value })}>{STYLES.map(x => <option key={x.id} value={x.id}>{x.en}</option>)}</select></Field>
      <Field label="On the website"><select className="os-input" disabled={off} value={f.status} onChange={e => set({ status: e.target.value })}><option value="active">Shown</option><option value="draft">Hidden</option><option value="archived">Archived</option></select></Field>
    </div>
    <Field label="Also show it in"><div className="os-chips">{cats.filter(c => c.id !== f.category).map(c => { const on = (f.also || []).includes(c.id); return <button key={c.id} type="button" disabled={off} className={on ? 'on' : ''} onClick={() => set({ also: on ? f.also.filter(x => x !== c.id) : [...(f.also || []), c.id] })}>{c.en}</button>; })}</div></Field>
    <Field label="Colours, for the colour filter"><div className="os-chips">{TONES.map(x => { const on = (f.tones || []).includes(x.id); return <button key={x.id} type="button" disabled={off} className={on ? 'on' : ''} onClick={() => set({ tones: on ? f.tones.filter(t => t !== x.id) : [...(f.tones || []), x.id] })}><i style={{ background: x.hex }} />{x.en}</button>; })}</div></Field>
    <Field label="Description in Arabic"><input className="os-input" dir="rtl" data-notr disabled={off} value={f.lineAr || ''} onChange={e => set({ lineAr: e.target.value })} /></Field>
    <Field label="Description in English"><input className="os-input" dir="ltr" data-notr disabled={off} value={f.line || ''} onChange={e => set({ line: e.target.value })} /></Field>
    <label className="os-check"><input type="checkbox" disabled={off} checked={f.collection === 'pick'} onChange={e => set({ collection: e.target.checked ? 'pick' : 'core' })} /> <span>Show it in the picks on the homepage</span></label>
  </>
);

function ProductDrawer({ sku, notify, onSaved, close }) {
  const [p, reload] = useData(`/admin/products/${sku}`);
  const [st] = useData('/admin/settings');
  const [edit, setEdit] = useState(null);
  if (!p || !st) return null;
  const f = edit || p, both = () => { reload(); onSaved(); };
  const save = async () => {
    try { await api(`/admin/products/${sku}`, { method: 'PUT', body: { name: f.name, nameAr: f.nameAr, price: f.price, line: f.line, lineAr: f.lineAr, flowers: f.line, flowersAr: f.lineAr, status: f.status, category: f.category, also: (f.also || []).filter(x => x !== f.category), style: f.style, tones: f.tones, collection: f.collection, base: p.updatedAt || null } }); notify('Product saved'); setEdit(null); both(); }
    catch (e) { notify(e.message, 'err'); }
  };
  return (
    <Drawer wide title={p.name} sub={p.sku} onClose={close}
      actions={<>{edit && <><button className="os-btn" disabled={!(Number(f.price) >= 0) || f.price === ''} onClick={save}>Save changes</button><button className="os-btn os-btn-ghost" onClick={() => setEdit(null)}>Discard</button></>}<a className="os-btn os-btn-ghost" href={`/products/${p.slug}`} target="_blank" rel="noreferrer">See it on the website</a></>}>
      <Bouquet f={f} set={x => setEdit({ ...f, ...x })} cats={st.categories || []} />
      <Recipe p={p} notify={notify} reload={both} />
      <PhotoOrder title="Photos" hint="The first photo is the one shoppers see first on the website." images={p.colors[0]?.images || []} category={p.category}
        save={async images => { try { await api(`/admin/products/${sku}/options`, { method: 'POST', body: { action: 'color-images', color: p.colors[0].code, images } }); notify('Photo order saved'); both(); } catch (e) { notify(e.message, 'err'); } }} />
    </Drawer>
  );
}

// Shows photos in order with controls to reorder, remove and add.
function PhotoOrder({ title, hint, images, category, save }) {
  const [list, setList] = useState(null);
  const [adding, setAdding] = useState(false);
  const cur = list || images;
  const mv = (i, d) => { const a = [...cur]; const [x] = a.splice(i, 1); a.splice(i + d, 0, x); setList(a); };
  return (
    <div className="os-block">
      <div className="os-row-between"><h4>{title}</h4>
        <span className="os-row">
          <button type="button" className="os-link" onClick={() => setAdding(true)}><ImageIcon size={13} /> Add photos</button>
          {list && <><button type="button" className="os-btn os-btn-ghost os-btn-sm" onClick={() => setList(null)}>Discard</button><button type="button" className="os-btn os-btn-sm" onClick={async () => { await save(list); setList(null); }}>Save order</button></>}
        </span>
      </div>
      {hint && <p className="os-muted os-small">{hint}</p>}
      <div className="os-porder">
        {cur.map((src, i) => (
          <figure key={src} className={i === 0 ? 'first' : ''}>
            <img src={small(src)} alt="" decoding="async" />
            {i === 0 && <figcaption>Main</figcaption>}
            <div>
              <button type="button" disabled={!i} onClick={() => mv(i, -1)} aria-label="Earlier">‹</button>
              <button type="button" onClick={() => setList(cur.filter(x => x !== src))} aria-label="Remove">×</button>
              <button type="button" disabled={i === cur.length - 1} onClick={() => mv(i, 1)} aria-label="Later">›</button>
            </div>
          </figure>
        ))}
        {!cur.length && <span className="os-muted os-small">No photos yet.</span>}
      </div>
      {adding && (
        <Modal title={title} onClose={() => setAdding(false)} actions={<button className="os-btn" onClick={() => setAdding(false)}>Done</button>}>
          <PhotoPicker initialCat={category} selected={cur} onToggle={(src, on) => setList(on ? cur.filter(x => x !== src) : [...cur, src])} />
        </Modal>
      )}
    </div>
  );
}

function NewProduct({ notify, close, onSaved }) {
  const [f, setF] = useState({ name: '', nameAr: '', category: 'wedding', collection: 'core', price: '', line: '', lineAr: '', style: 'hand', tones: [], status: 'draft', images: [] });
  const [st] = useData('/admin/settings');
  if (!st) return null;
  const save = async () => {
    try { const p = await api('/admin/products', { method: 'POST', body: { ...f, name: f.name || f.nameAr, nameAr: f.nameAr || f.name, flowers: f.line, flowersAr: f.lineAr } }); notify(`${p.sku} saved`); onSaved(p); }
    catch (e) { notify(e.message, 'err'); }
  };
  return (
    <Drawer wide title="New bouquet" sub="The code is made by itself from the occasion." onClose={close} actions={<button className="os-btn" disabled={!(f.name || f.nameAr) || !(Number(f.price) > 0)} onClick={save}>Save bouquet</button>}>
      <Bouquet f={f} set={x => setF(k => ({ ...k, ...x }))} cats={st.categories || []} />
      <div className="os-block"><h4>Photos</h4><PhotoPicker uploadTo={f.category} initialCat="uploads" selected={f.images} onToggle={(src, on) => setF(x => ({ ...x, images: on ? x.images.filter(i => i !== src) : [...x.images, src] }))} /></div>
    </Drawer>
  );
}

/* ------------------------------------------------------------------ Stock */
export function Stock({ notify }) {
  const [every, reload] = useData('/admin/stock');
  const rows = every && every.filter(r => r.isMaterial && r.status !== 'archived');
  const [moves, reloadMoves] = useData('/admin/movements');
  const [view, setView] = useState('levels');
  const [cat, setCat] = useState('all');
  const [flag, setFlag] = useState('all');
  const [q, setQ] = useState('');
  const [act, setAct] = useState(null);
  const [count, setCount] = useState(null);
  const [mv, setMv] = useState(null);
  // A scan counts one piece during a count, adds a line when moving stock, and finds the item otherwise.
  const onScan = code => {
    const r = findByCode(rows || [], code);
    if (!r) { notify(`No item with barcode ${code}`, 'err'); return; }
    if (count) { setCount(c => ({ ...c, lines: { ...c.lines, [r.sku]: (Number(c.lines[r.sku]) || 0) + 1 }, last: r.sku })); notify(`${r.name} ${r.size}: ${(Number(count.lines[r.sku]) || 0) + 1} counted`); }
    else if (mv) setMv(m => ({ ...m, lines: { ...m.lines, [r.sku]: (m.lines[r.sku] || 0) + 1 } }));
    else setQ(r.sku);
  };
  useScanGun(onScan, !!rows && !act);
  if (!rows) return <div className="os-loading" />;
  const shown = rows.filter(r => (cat === 'all' || r.category === cat) && (flag === 'all' || (flag === 'out' ? r.available === 0 : flag === 'low' ? r.available > 0 && r.available <= 2 : r.per.SHR.onHand === 0 && r.per.WH.onHand > 0)) && (!q || `${r.name} ${r.sku} ${r.color} ${r.barcode}`.toLowerCase().includes(q.toLowerCase())));
  const units = rows.reduce((a, r) => a + r.per.SHR.onHand + r.per.WH.onHand, 0);
  const done = () => { reload(); reloadMoves(); setAct(null); };
  return (
    <>
      <div className="os-head"><div><h1>Stock moves</h1><p className="os-muted">Every material that came in, went into a bouquet or was counted.</p></div>
        <div className="os-head-actions"><button className="os-btn os-btn-ghost" onClick={() => setCount({ location: 'WH', lines: {} })}><ClipboardList size={15} /> Cycle count</button><ScanButton onScan={onScan} label="Scan" title="Find an item" /><a className="os-btn os-btn-ghost" href="#/os/labels">Labels</a></div></div>
      <div className="os-stats">
        <Stat label="Units on hand" value={num(units)} />
        <Stat label="Value at cost" value={egp(rows.reduce((a, r) => a + r.cost * (r.per.SHR.onHand + r.per.WH.onHand), 0))} />
        <Stat label="Options out of stock" value={rows.filter(r => r.available === 0).length} sub={`${rows.filter(r => r.available > 0 && r.available <= 2).length} running low`} />
      </div>
      <div className="os-tabs"><button className={view === 'levels' ? 'on' : ''} onClick={() => setView('levels')}>Levels</button><button className={view === 'ledger' ? 'on' : ''} onClick={() => setView('ledger')}>Movement ledger</button></div>
      {view === 'levels' ? (
        <>
          <div className="os-filters">
            <input className="os-input" placeholder="Search style, SKU or colour" value={q} onChange={e => setQ(e.target.value)} />
            <div className="os-seg">{[['all', 'All'], ['low', 'Low'], ['out', 'Out']].map(([k, l]) => <button key={k} className={flag === k ? 'on' : ''} onClick={() => setFlag(k)}>{l}</button>)}</div>
          </div>
          <section className="os-card os-flush">
            <table className="os-table os-dense">
              <thead><tr><th>Item</th><th>SKU</th><th>Light</th><th className="r">Studio</th><th className="r">Materials store</th><th className="r">Held</th><th className="r">Available</th><th /></tr></thead>
              <tbody>{shown.slice(0, 250).map(r => (
                <tr key={r.sku}>
                  <td><div className="os-item"><Thumb src={r.image} size={34} /><span><b>{r.name}</b><small><i className="os-dot" style={{ background: r.hex }} />{r.color}</small></span></div></td>
                  <td className="mono">{r.sku}</td>
                  <td>{r.size === 'OS' ? '—' : r.size}</td>
                  <td className="r">{r.per.SHR.onHand}</td>
                  <td className="r">{r.per.WH.onHand}</td>
                  <td className="r">{r.per.SHR.reserved + r.per.WH.reserved || ''}</td>
                  <td className="r"><span className={r.available === 0 ? 'os-pill red' : r.available <= 2 ? 'os-pill amber' : 'os-pill'}>{r.available}</span></td>
                  <td className="r nowrap"><button className="os-ibtn" title="Adjust" onClick={() => setAct({ kind: 'adjust', r, location: 'SHR', qty: 1, reason: 'Received from supplier' })}><SlidersHorizontal size={15} /></button><button className="os-ibtn" title="Transfer" onClick={() => setAct({ kind: 'transfer', r, from: 'WH', to: 'SHR', qty: 1 })}><ArrowLeftRight size={15} /></button></td>
                </tr>
              ))}</tbody>
            </table>
            {shown.length > 250 && <p className="os-muted os-pad">Showing 250 of {shown.length}. Narrow the search to see more.</p>}
          </section>
        </>
      ) : (
        <section className="os-card os-flush">
          <table className="os-table os-dense"><thead><tr><th>When</th><th>Type</th><th>SKU</th><th>Location</th><th className="r">Qty</th><th>Reference</th><th>By</th></tr></thead>
            <tbody>{(moves || []).map(m => <tr key={m.id}><td>{dateTime(m.at)}</td><td><Badge tone={m.qty > 0 ? 'green' : m.type === 'sale' ? 'blue' : 'grey'}>{m.type.replace('_', ' ').replace(/^./, c => c.toUpperCase())}</Badge></td><td className="mono">{m.sku}</td><td>{m.location}</td><td className={`r ${m.qty > 0 ? 'os-green-t' : ''}`}>{m.qty > 0 ? `+${m.qty}` : m.qty}</td><td>{m.ref}</td><td>{m.by}</td></tr>)}</tbody></table>
        </section>
      )}
      {act?.kind === 'adjust' && (
        <Modal title={`Adjust ${act.r.name} · ${act.r.color} · ${act.r.size}`} onClose={() => setAct(null)} actions={<button className="os-btn" onClick={async () => { try { await api('/admin/stock/adjust', { method: 'POST', body: { sku: act.r.sku, location: act.location, qty: act.qty, reason: act.reason } }); notify('Stock adjusted'); done(); } catch (e) { notify(e.message, 'err'); } }}>Save adjustment</button>}>
          <div className="os-grid2">
            <Field label="Location"><select className="os-input" value={act.location} onChange={e => setAct({ ...act, location: e.target.value })}><option value="SHR">Studio ({act.r.per.SHR.onHand})</option><option value="WH">Materials store ({act.r.per.WH.onHand})</option></select></Field>
            <Field label="Change (use minus to remove)"><input className="os-input" type="number" value={act.qty} onChange={e => setAct({ ...act, qty: +e.target.value })} /></Field>
          </div>
          <Field label="Reason"><select className="os-input" value={act.reason} onChange={e => setAct({ ...act, reason: e.target.value })}>{['Received from supplier', 'Damaged', 'Found in count', 'Missing in count', 'Sample for shoot', 'Gift or influencer'].map(x => <option key={x}>{x}</option>)}</select></Field>
        </Modal>
      )}
      {act?.kind === 'transfer' && (
        <Modal title={`Move ${act.r.name} · ${act.r.color} · ${act.r.size}`} onClose={() => setAct(null)} actions={<button className="os-btn" onClick={async () => { try { await api('/admin/stock/transfer', { method: 'POST', body: { sku: act.r.sku, from: act.from, to: act.to, qty: act.qty } }); notify('Moved'); done(); } catch (e) { notify(e.message, 'err'); } }}>Move stock</button>}>
          <div className="os-grid3">
            <Field label="From"><select className="os-input" value={act.from} onChange={e => setAct({ ...act, from: e.target.value, to: e.target.value === 'SHR' ? 'WH' : 'SHR' })}><option value="WH">Materials store</option><option value="SHR">Studio</option></select></Field>
            <Field label="To"><input className="os-input" disabled value={act.to === 'SHR' ? 'Studio' : 'Materials store'} /></Field>
            <Field label="Quantity"><input className="os-input" type="number" min="1" value={act.qty} onChange={e => setAct({ ...act, qty: +e.target.value })} /></Field>
          </div>
        </Modal>
      )}
      {mv && (
        <Drawer wide title="Move stock" sub="Between the materials store and the studio" onClose={() => setMv(null)}
          actions={<button className="os-btn" disabled={!Object.keys(mv.lines).length} onClick={async () => {
            let n = 0;
            for (const [sku, qty] of Object.entries(mv.lines)) { try { await api('/admin/stock/transfer', { method: 'POST', body: { sku, from: mv.from, to: mv.to, qty: Number(qty) } }); n += Number(qty); } catch (e) { notify(`${sku}: ${e.message}`, 'err'); } }
            notify(`${n} pieces moved`); setMv(null); reload(); reloadMoves();
          }}><ArrowLeftRight size={15} /> Move</button>}>
          <div className="os-row-between os-wrap"><div className="os-seg"><button className={mv.from === 'WH' ? 'on' : ''} onClick={() => setMv({ ...mv, from: 'WH', to: 'SHR' })}>Materials store → studio</button><button className={mv.from === 'SHR' ? 'on' : ''} onClick={() => setMv({ ...mv, from: 'SHR', to: 'WH' })}>Studio → materials store</button></div>
            <ScanButton keepOpen onScan={onScan} label="Scan pieces" title="Scan each piece to move" /></div>
          <input className="os-input" placeholder="Find an item to add" value={mv.q || ''} onChange={e => setMv({ ...mv, q: e.target.value })} />
          {mv.q && <ul className="os-list os-pick-list">{rows.filter(r => `${r.name} ${r.sku} ${r.color} ${r.barcode}`.toLowerCase().includes(mv.q.toLowerCase())).slice(0, 12).map(r => <li key={r.sku}><div><b>{r.name}</b><small>{r.color} · {r.size} · {r.per[mv.from].onHand - r.per[mv.from].reserved} free</small></div><button className="os-btn os-btn-sm" onClick={() => setMv({ ...mv, q: '', lines: { ...mv.lines, [r.sku]: (mv.lines[r.sku] || 0) + 1 } })}>Add</button></li>)}</ul>}
          {!Object.keys(mv.lines).length ? <Empty>Scan or add the pieces to move.</Empty> : (
            <table className="os-table"><thead><tr><th>Item</th><th className="r">Free at source</th><th className="r">Move</th><th /></tr></thead>
              <tbody>{Object.entries(mv.lines).map(([sku, qty]) => { const r = rows.find(x => x.sku === sku); const free = r.per[mv.from].onHand - r.per[mv.from].reserved; return <tr key={sku}><td>{r.name} · {r.color} · {r.size}</td><td className={`r ${qty > free ? 'os-red-t' : ''}`}>{free}</td><td className="r"><input className="os-input os-input-sm" type="number" min="1" value={qty} onChange={e => setMv({ ...mv, lines: { ...mv.lines, [sku]: Math.max(1, Number(e.target.value) || 1) } })} /></td><td className="r"><button className="os-ibtn" aria-label="Remove" onClick={() => { const l = { ...mv.lines }; delete l[sku]; setMv({ ...mv, lines: l }); }}><XIcon size={14} /></button></td></tr>; })}</tbody></table>
          )}
        </Drawer>
      )}
      {count && (
        <Drawer wide title="Cycle count" sub="Count what is physically there. Differences are posted to the ledger." onClose={() => setCount(null)}
          actions={<button className="os-btn" onClick={async () => { const counts = Object.entries(count.lines).map(([sku, counted]) => ({ sku, counted })); if (!counts.length) return; try { const r = await api('/admin/stock/count', { method: 'POST', body: { location: count.location, counts } }); notify(`${r.lines} lines counted · variance ${r.variance}`); setCount(null); reload(); reloadMoves(); } catch (e) { notify(e.message, 'err'); } }}>Post count</button>}>
          <div className="os-row-between os-wrap"><div className="os-seg"><button className={count.location === 'SHR' ? 'on' : ''} onClick={() => setCount({ location: 'WH', lines: {} })}>Studio</button><button className={count.location === 'WH' ? 'on' : ''} onClick={() => setCount({ location: 'WH', lines: {} })}>Materials store</button></div>
            <ScanButton keepOpen onScan={onScan} label="Count by scanning" title="Scan every piece once" /></div>
          <p className="os-muted os-small">Scan each piece once with the camera or the scanner gun and it is counted, or type the number. Items you leave empty keep their system number.</p>
          <input className="os-input" placeholder="Find an item" value={count.q || ''} onChange={e => setCount({ ...count, q: e.target.value })} />
          <table className="os-table os-dense"><thead><tr><th>Item</th><th className="r">System</th><th className="r">Counted</th></tr></thead>
            <tbody>{[...rows].sort((a, b) => (count.lines[b.sku] !== undefined) - (count.lines[a.sku] !== undefined)).filter(r => !count.q || `${r.name} ${r.sku} ${r.color} ${r.barcode}`.toLowerCase().includes(count.q.toLowerCase())).slice(0, 150).map(r => <tr key={r.sku} className={count.last === r.sku ? 'os-hl' : ''}><td>{r.name} · {r.color} · {r.size}<small className="mono">{r.barcode}</small></td><td className="r">{r.per[count.location].onHand}</td><td className="r"><input className="os-input os-input-sm" type="number" min="0" placeholder={r.per[count.location].onHand} value={count.lines[r.sku] ?? ''} onChange={e => setCount({ ...count, lines: { ...count.lines, [r.sku]: e.target.value } })} /></td></tr>)}</tbody></table>
        </Drawer>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ Purchasing */
export function Purchasing({ notify, route = [] }) {
  const [data, reload] = useData('/admin/purchasing');
  const [ap] = useData('/admin/accounting/reports/payables');
  const [recv, setRecv] = useState(null);
  const [report] = useData('/admin/reports?days=30');
  const [stock] = useData('/admin/stock');
  const [draft, setDraft] = useState(null);
  const [newSup, setNewSup] = useState(null);
  if (!data || !stock || !report) return <div className="os-loading" />;
  const sup = id => data.suppliers.find(s => s.id === id);
  // Suggest reorders: styles with less than 3 weeks of cover at current pace.
  const suggestions = report.products.filter(p => p.weeksCover !== null && p.weeksCover < 3).slice(0, 8);
  const act = async (po, a, body) => { try { const r = await api(`/admin/purchase-orders/${po.id}/${a}`, { method: 'POST', body }); notify(a === 'receive' ? `${po.id} received into the materials store · bill ${r.billId}` : `${po.id} sent to supplier`); setRecv(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  const owed = id => ap?.find(x => x.party === id)?.total || 0;
  const startDraft = p => {
    const lines = stock.filter(r => r.productSku === p.sku && r.available <= 2).map(r => ({ sku: r.sku, qty: Math.max(2, 4 - r.available), cost: r.cost, label: `${r.color} ${r.size}` }));
    setDraft({ supplierId: data.suppliers[0]?.id || '', lines, title: p.name });
  };
  return (
    <>
      <div className="os-head"><div><h1>Purchasing</h1><p className="os-muted">Purchase orders, suppliers and reorder suggestions from the sales pace.</p></div></div>
      <div className="os-cols">
        <section className="os-card os-span2 os-flush">
          <div className="os-card-head os-pad"><h2>Purchase orders</h2></div>
          <table className="os-table"><thead><tr><th>PO</th><th>Supplier</th><th>Created</th><th>Units</th><th className="r">Value</th><th>Status</th><th>ETA</th><th /></tr></thead>
            <tbody>{data.orders.map(po => {
              const units = po.lines.reduce((a, l) => a + l.qty, 0);
              return <tr key={po.id}><td><b>{po.id}</b></td><td>{sup(po.supplierId)?.name}</td><td>{shortDate(po.createdAt)}</td><td>{units}</td><td className="r">{egp(po.lines.reduce((a, l) => a + l.qty * l.cost, 0))}</td><td><Badge status={po.status} /></td><td>{po.eta ? shortDate(po.eta) : '—'}</td>
                <td className="r">{po.status === 'draft' && <button className="os-btn os-btn-sm" onClick={() => act(po, 'send')}><Send size={13} /> Send</button>}{po.status === 'in_transit' && <button className="os-btn os-btn-sm" onClick={() => setRecv({ po, supplierRef: '' })}><PackageCheck size={13} /> Receive</button>}{po.billId && <a className="os-link mono" href={`#/os/invoices/bills/${po.billId}`}>{po.billId}</a>}</td></tr>;
            })}</tbody></table>
        </section>
        <section className="os-card">
          <div className="os-card-head"><h2>Reorder suggestions</h2></div>
          <p className="os-muted os-small">Styles with under three weeks of stock at the last 30 days’ pace.</p>
          <ul className="os-list">{suggestions.map(p => <li key={p.sku}><Thumb src={p.image} size={38} /><div><b>{p.name}</b><small>{p.units} sold · {p.onHand} left · {p.weeksCover} wks cover</small></div><button className="os-btn os-btn-sm os-btn-ghost" onClick={() => startDraft(p)}>Draft PO</button></li>)}</ul>
          {!suggestions.length && <Empty>Cover looks healthy.</Empty>}
        </section>
      </div>
      <section className="os-card">
        <div className="os-card-head"><h2>Suppliers</h2><button className="os-btn os-btn-sm" onClick={() => setNewSup({ name: '', country: 'Egypt', leadDays: 14, terms: '', contact: '', categories: [] })}><Plus size={13} /> Add supplier</button></div>
        {!data.suppliers.length && <Empty>No suppliers yet. Add each factory or importer you buy from, then draft orders to them.</Empty>}
        <table className="os-table"><thead><tr><th>Supplier</th><th>Country</th><th>Lead time</th><th>Terms</th><th>Categories</th><th className="r">We owe</th></tr></thead>
          <tbody>{data.suppliers.map(s => <tr key={s.id} className="click" onClick={() => { window.location.hash = `#/os/purchasing/supplier/${s.id}`; }}><td><b>{s.name}</b><small>{s.contact}{s.phone ? ` · ${s.phone}` : ''}</small></td><td>{s.country}</td><td>{s.leadDays} days</td><td>{s.terms}</td><td>{(s.categories || []).map(c => CAT[c] || c).join(', ')}</td><td className="r">{egp(owed(s.id))}</td></tr>)}</tbody></table>
      </section>
      {route[0] === 'supplier' && route[1] && <SupplierDrawer id={route[1]} notify={notify} onChange={reload} close={() => { window.location.hash = '#/os/purchasing'; }} />}
      {recv && (
        <Modal title={`Receive ${recv.po.id}`} onClose={() => setRecv(null)} actions={<button className="os-btn" onClick={() => act(recv.po, 'receive', { supplierRef: recv.supplierRef })}><PackageCheck size={15} /> Receive into the materials store</button>}>
          <p className="os-muted os-small">The items go into the materials store, each item's cost becomes the average of what was on hand and this delivery, and a supplier bill is recorded with {`VAT`} if the supplier charges it.</p>
          <Field label="Supplier's invoice number"><input className="os-input" autoFocus value={recv.supplierRef} onChange={e => setRecv({ ...recv, supplierRef: e.target.value })} placeholder="As written on their invoice" /></Field>
          <table className="os-table"><tbody>{recv.po.lines.map(l => <tr key={l.sku}><td className="mono">{l.sku}</td><td className="r">{l.qty} × {egp(l.cost)}</td></tr>)}</tbody></table>
        </Modal>
      )}
      {newSup && (
        <Modal title="New supplier" onClose={() => setNewSup(null)} actions={<button className="os-btn" disabled={!newSup.name.trim()} onClick={async () => { try { const x = await api('/admin/suppliers', { method: 'POST', body: newSup }); notify(`${x.name} added`); setNewSup(null); reload(); } catch (e) { notify(e.message, 'err'); } }}>Add supplier</button>}>
          <div className="os-grid2">
            <Field label="Name"><input className="os-input" autoFocus value={newSup.name} onChange={e => setNewSup({ ...newSup, name: e.target.value })} placeholder="e.g. Zhongshan lighting factory" /></Field>
            <Field label="Country"><input className="os-input" value={newSup.country} onChange={e => setNewSup({ ...newSup, country: e.target.value })} /></Field>
            <Field label="Lead time (days)"><input className="os-input" type="number" value={newSup.leadDays} onChange={e => setNewSup({ ...newSup, leadDays: e.target.value })} /></Field>
            <Field label="Contact"><input className="os-input" value={newSup.contact} onChange={e => setNewSup({ ...newSup, contact: e.target.value })} placeholder="Name and phone" /></Field>
          </div>
          <Field label="Payment terms"><input className="os-input" value={newSup.terms} onChange={e => setNewSup({ ...newSup, terms: e.target.value })} placeholder="e.g. 30% deposit, 70% before shipping" /></Field>
          <Field label="Categories"><div className="os-chips">{Object.entries(CAT).map(([id, n]) => <button type="button" key={id} className={newSup.categories.includes(id) ? 'os-chip-on' : 'os-chip'} onClick={() => setNewSup({ ...newSup, categories: newSup.categories.includes(id) ? newSup.categories.filter(x => x !== id) : [...newSup.categories, id] })}>{n}</button>)}</div></Field>
        </Modal>
      )}
      {draft && (
        <Modal title={`Draft PO · ${draft.title}`} onClose={() => setDraft(null)} actions={<button className="os-btn" disabled={!draft.lines.length} onClick={async () => { try { const po = await api('/admin/purchase-orders', { method: 'POST', body: draft }); notify(`${po.id} drafted`); setDraft(null); reload(); } catch (e) { notify(e.message, 'err'); } }}>Create draft</button>}>
          <Field label="Supplier"><select className="os-input" value={draft.supplierId} onChange={e => setDraft({ ...draft, supplierId: e.target.value })}>{data.suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          {draft.lines.length ? draft.lines.map((l, i) => <div key={l.sku} className="os-row-between os-poline"><span>{l.label}<small className="mono"> {l.sku}</small></span><input className="os-input os-input-sm" type="number" min="0" value={l.qty} onChange={e => setDraft({ ...draft, lines: draft.lines.map((x, j) => j === i ? { ...x, qty: +e.target.value } : x) })} /></div>) : <Empty>No sizes are low on this style right now.</Empty>}
          <p className="os-muted os-small">Value {egp(draft.lines.reduce((a, l) => a + l.qty * l.cost, 0))} at current unit cost.</p>
        </Modal>
      )}
    </>
  );
}
