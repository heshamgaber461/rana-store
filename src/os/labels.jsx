import { useMemo, useState } from 'react';
import { Printer, Trash2, Plus, Minus, Pencil } from 'lucide-react';
import { api } from '../lib/api.js';
import { useData, Thumb, Empty, Field, Modal } from './ui.jsx';
import { Barcode, ScanButton, useScanGun, findByCode } from './barcode.jsx';
import { LabelSheet, LABEL_SIZES, printNow } from './print.jsx';

// Barcode labels: pick items (or scan them), choose how many and which label size, print.
export function Labels({ notify }) {
  const [stock, reload] = useData('/admin/stock');
  const [q, setQ] = useState('');
  const [list, setList] = useState([]);
  const [size, setSize] = useState(() => localStorage.getItem('pl.labels.size') || '50x25');
  const [show, setShow] = useState(() => { try { return JSON.parse(localStorage.getItem('pl.labels.show')) || { brand: true, name: true, variant: true, price: true, sku: false }; } catch { return { brand: true, name: true, variant: true, price: true, sku: false }; } });
  const [edit, setEdit] = useState(null);
  const add = (r, n = 1) => setList(l => l.some(x => x.sku === r.sku) ? l.map(x => x.sku === r.sku ? { ...x, n: x.n + n } : x) : [...l, { ...r, n }]);
  const onScan = code => { const r = findByCode(stock || [], code); if (r) { add(r); notify(`${r.name} added`); } else notify(`No item with barcode ${code}`, 'err'); };
  useScanGun(onScan, !!stock);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return (stock || []).filter(r => [r.name, r.sku, r.barcode, r.color, r.size].join(' ').toLowerCase().includes(s)).slice(0, 40);
  }, [stock, q]);
  if (!stock) return <div className="os-loading" />;
  const items = list.flatMap(x => Array.from({ length: x.n }, () => x));
  const keep = (k, v) => { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); };
  const print = () => printNow(<LabelSheet items={items} sizeKey={size} show={show} />, LABEL_SIZES[size].sheet ? 'A4' : `${LABEL_SIZES[size].w}mm ${LABEL_SIZES[size].h}mm`);
  const fromStock = loc => { const rows = stock.filter(r => (loc === 'all' ? r.per.SHR.onHand + r.per.WH.onHand : r.per[loc].onHand) > 0); setList(rows.map(r => ({ ...r, n: loc === 'all' ? r.per.SHR.onHand + r.per.WH.onHand : r.per[loc].onHand }))); };
  return (
    <>
      <div className="os-head"><div><h1>Barcode labels</h1><p className="os-muted">Every item has a barcode. Items that came without one got a shop barcode starting 200. Print labels for the shelf or the box, then scan them at the till.</p></div>
        <div className="os-head-actions"><ScanButton keepOpen onScan={onScan} label="Scan items" title="Scan items to label" /></div></div>
      <div className="os-cols">
        <section className="os-card os-span2">
          <div className="os-card-head"><h2>Items to print</h2><div className="os-seg"><button onClick={() => fromStock('SHR')}>All studio stock</button><button onClick={() => fromStock('WH')}>All materials store stock</button>{!!list.length && <button onClick={() => setList([])}>Clear</button>}</div></div>
          <input className="os-input" placeholder="Search by name, SKU or barcode to add" value={q} onChange={e => setQ(e.target.value)} />
          {!!shown.length && <ul className="os-list os-pick-list">{shown.map(r => <li key={r.sku}><Thumb src={r.image} size={34} /><div><b>{r.name}</b><small>{r.color} · {r.size} · <span className="mono">{r.barcode}</span></small></div><button className="os-btn os-btn-sm" onClick={() => { add(r); setQ(''); }}><Plus size={13} /> Add</button></li>)}</ul>}
          {!list.length ? <Empty>Search, scan, or add a whole location's stock.</Empty> : (
            <table className="os-table"><thead><tr><th>Item</th><th>Barcode</th><th className="r">Labels</th><th /></tr></thead>
              <tbody>{list.map(x => (
                <tr key={x.sku}><td><b>{x.name}</b><small>{x.color} · {x.size}</small></td><td><span className="mono">{x.barcode}</span> <button className="os-ibtn os-ibtn-sm" title="Change barcode" onClick={() => setEdit({ sku: x.sku, barcode: x.barcode })}><Pencil size={13} /></button></td>
                  <td className="r"><div className="os-qty"><button onClick={() => setList(l => l.map(y => y.sku === x.sku ? { ...y, n: Math.max(1, y.n - 1) } : y))}><Minus size={12} /></button><span>{x.n}</span><button onClick={() => setList(l => l.map(y => y.sku === x.sku ? { ...y, n: y.n + 1 } : y))}><Plus size={12} /></button></div></td>
                  <td className="r"><button className="os-ibtn" aria-label="Remove" onClick={() => setList(l => l.filter(y => y.sku !== x.sku))}><Trash2 size={14} /></button></td></tr>
              ))}</tbody></table>
          )}
        </section>
        <section className="os-card">
          <div className="os-card-head"><h2>Label</h2></div>
          <Field label="Size"><select className="os-input" value={size} onChange={e => { setSize(e.target.value); keep('pl.labels.size', e.target.value); }}>{Object.entries(LABEL_SIZES).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></Field>
          {[['brand', 'Shop name'], ['name', 'Item name'], ['variant', 'Colour and size'], ['price', 'Price'], ['sku', 'SKU']].map(([k, l]) => <label key={k} className="os-check"><input type="checkbox" checked={!!show[k]} onChange={e => { const v = { ...show, [k]: e.target.checked }; setShow(v); keep('pl.labels.show', v); }} /> {l}</label>)}
          <div className="os-label-preview" data-notr>{list[0] ? <LabelSheet items={[list[0]]} sizeKey={size} show={show} /> : <p className="os-muted os-small">A preview shows here.</p>}</div>
          <button className="os-btn os-btn-lg" disabled={!items.length} onClick={print}><Printer size={16} /> Print {items.length} label{items.length === 1 ? '' : 's'}</button>
          <p className="os-muted os-small">For a label printer, choose its paper size in the print window and set margins to none.</p>
        </section>
      </div>
      {edit && (
        <Modal title="Change barcode" onClose={() => setEdit(null)} actions={<button className="os-btn" onClick={async () => { try { await api(`/admin/barcodes/${edit.sku}`, { method: 'PATCH', body: { barcode: edit.barcode } }); notify('Barcode saved'); setList(l => l.map(y => y.sku === edit.sku ? { ...y, barcode: edit.barcode } : y)); setEdit(null); reload(); } catch (e) { notify(e.message, 'err'); } }}>Save</button>}>
          <p className="os-muted os-small">If the box already has the maker’s barcode, scan it here so the till recognises the box.</p>
          <Field label="Barcode"><div className="os-row"><input className="os-input" data-scan="1" autoFocus value={edit.barcode} onChange={e => setEdit({ ...edit, barcode: e.target.value.trim() })} /><ScanButton label="Camera" onScan={c => setEdit(x => ({ ...x, barcode: c }))} /></div></Field>
          <div className="os-center-x"><Barcode value={edit.barcode} height={50} /></div>
        </Modal>
      )}
    </>
  );
}
