// The studio till: scan or tap items, discounts by amount or percent, price levels and cartons,
// split payments into the right account, sales on account with installments, held sales and quotes.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Minus, Trash2, Printer, MessageCircle, PauseCircle, FileText, UserPlus, X } from 'lucide-react';
import { api, egp, dateTime, STATIC } from '../lib/api.js';
import { useData, Thumb, Empty, Field, Modal, SOURCE, PAY } from './ui.jsx';
import { ScanButton, useScanGun, findByCode } from './barcode.jsx';
import { InvoiceDoc, ReceiptDoc, QuoteDoc, printNow, money, receiptPage } from './print.jsx';
import { queueSale, pendingBySku, useQueue, useOnline } from './offline.js';

export const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
export const egp2 = n => { const v = r2(n); return Number.isInteger(v) ? egp(v) : `EGP ${v.toLocaleString('en-US', { minimumFractionDigits: 2 })}`; };
export const LEVELS = { 1: 'Retail', 2: 'Wholesale', 3: 'Half wholesale' };
export const METHOD = { cash: 'Cash', card: 'Card', instapay: 'InstaPay', wallet: 'Wallet' };
const HELD = 'pl.os.held';
const digits = v => String(v || '').replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g, '');
export const waLink = (phone, text) => `https://wa.me/${digits(phone).replace(/^0/, '20')}?text=${encodeURIComponent(text)}`;
const dayPlus = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

export function invoiceText(inv) {
  const l = inv.lines.filter(x => x.kind !== 'discount').map(x => `• ${x.name}${x.desc ? ` (${x.desc})` : ''} × ${x.qty} = ${money(x.gross)}`);
  const d = inv.lines.find(x => x.kind === 'discount');
  return [`${inv.seller?.legalName || 'Rana Gaber'}`, `فاتورة رقم ${inv.id}`, new Date(inv.date).toLocaleDateString('en-GB'), '', ...l, d ? `الخصم: ${money(-d.gross)}` : '', `الإجمالي: ${money(inv.gross)} ج.م`, inv.due > 0 ? `المتبقي: ${money(inv.due)} ج.م` : '', ...(inv.installments || []).map(i => `قسط ${i.due}: ${money(i.amount)}`), '', 'شكرًا لاختياركم رانا جابر'].filter((x, i, a) => x || a[i - 1]).join('\n');
}

// Amount or percent, switched with one tap.
export function Discount({ value, pct, onChange, onPct, label = 'Discount' }) {
  return <span className="os-disc"><input className="os-input os-input-sm" type="number" min="0" step="any" inputMode="decimal" aria-label={label} placeholder="0" value={value} onChange={e => onChange(e.target.value)} /><button type="button" className={pct ? 'on' : ''} title="Amount or percent" onClick={onPct}>{pct ? '%' : 'EGP'}</button></span>;
}

export function AccountPick({ method, accounts, value, onChange, label = 'Which account did it go into?' }) {
  const list = accounts.filter(a => a.method === method);
  if (method === 'cash') return null;
  if (!list.length) return <p className="os-warn os-small">Add a receiving account for this way of paying first, from Cash boxes.</p>;
  return <div className="os-accs"><p>{label}</p><div>{list.map(a => <button type="button" key={a.id} className={value === a.id ? 'on' : ''} onClick={() => onChange(a.id)}><b>{a.name}</b>{a.number && <small data-notr dir="ltr">{a.number}</small>}</button>)}</div></div>;
}

export function Pos({ route = [], notify, user }) {
  const [stock, reload] = useData('/admin/stock');
  const [till, reloadTill] = useData('/admin/till');
  const [clients, reloadClients] = useData('/admin/till/clients');
  const owner = ['owner', 'developer'].includes(user?.role);
  const [q, setQ] = useState('');
  const [cart, setCart] = useState([]);
  const [pick, setPick] = useState(null);
  const [client, setClient] = useState(null);
  const [fresh, setFresh] = useState(null);
  const [cq, setCq] = useState('');
  const [level, setLevel] = useState(1);
  const [loc, setLoc] = useState('SHR');
  const [disc, setDisc] = useState('');
  const [discPct, setDiscPct] = useState(false);
  const [note, setNote] = useState('');
  const [quoteId, setQuoteId] = useState('');
  const [paying, setPaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [held, setHeld] = useState(() => { try { return JSON.parse(localStorage.getItem(HELD) || '[]'); } catch { return []; } });
  const [showHeld, setShowHeld] = useState(false);
  const find = useRef(null);
  const queue = useQueue();
  const online = useOnline();
  const pending = useMemo(() => pendingBySku(), [queue]); // eslint-disable-line react-hooks/exhaustive-deps
  const floor = () => 9999;   // made to order: nothing to run out
  void pending;
  const bySku = useMemo(() => new Map((stock || []).map(r => [r.sku, r])), [stock]);
  const products = useMemo(() => {
    const m = new Map();
    for (const r of stock || []) { if (r.status === 'archived' || r.isMaterial) continue; const e = m.get(r.productSku) || { ...r, sku: r.productSku, rows: [] }; e.rows.push(r); m.set(r.productSku, e); }
    return [...m.values()];
  }, [stock]);
  const saveHeld = l => { setHeld(l); try { localStorage.setItem(HELD, JSON.stringify(l)); } catch { /* storage full */ } };

  // The same rule as the server: the client's own price, then their level, then the shelf price; cartons have their own.
  const priceOf = (r, pack) => {
    if (client?.specials?.[r.productSku] > 0) return Number(client.specials[r.productSku]);
    const lv = level === 2 ? r.wholesale : level === 3 ? r.half : 0;
    const one = lv > 0 ? lv : r.price;
    return pack && r.pack?.size > 1 && r.pack.price > 0 ? Math.min(one, r.pack.price / r.pack.size) : one;
  };
  const lines = cart.map(x => {
    const r = bySku.get(x.sku); if (!r) return null;
    const step = x.pack && r.pack ? r.pack.size : 1, pieces = (Number(x.qty) || 0) * step;
    const price = x.price !== undefined && x.price !== '' ? Number(x.price) : priceOf(r, x.pack);
    const gross = r2(price * pieces), d = Math.min(gross, x.pct ? r2(gross * (Number(x.disc) || 0) / 100) : r2(x.disc));
    return { ...x, r, step, pieces, unit: price, gross, d, total: r2(gross - d) };
  }).filter(Boolean);
  const subtotal = r2(lines.reduce((a, l) => a + l.total, 0));
  const saleDisc = Math.min(subtotal, discPct ? r2(subtotal * (Number(disc) || 0) / 100) : r2(disc));
  const total = r2(subtotal - saleDisc);
  const used = sku => lines.filter(l => l.sku === sku).reduce((a, l) => a + l.pieces, 0);

  const add = (r, n = 1) => {
    setCart(c => { const i = c.findIndex(x => x.sku === r.sku && !x.pack); return i >= 0 ? c.map((x, j) => (j === i ? { ...x, qty: (Number(x.qty) || 0) + n } : x)) : [...c, { key: `${r.sku}-${Date.now()}`, sku: r.sku, qty: n, disc: '', pct: false }]; });
    setPick(null); setQ('');
  };
  const addScanned = (code, n = 1) => {
    const r = findByCode(stock || [], code);
    if (!r) { notify(`No item with barcode ${code}`, 'err'); return; }
    if (floor(r) - used(r.sku) < n) { notify(loc === 'SHR' ? `${r.name} ${r.size} is not on the studio` : `${r.name} ${r.size} is not in the materials store.`, 'err'); return; }
    add(r, n); notify(`${r.name} · ${r.color} ${r.size !== 'OS' ? r.size : ''} added`);
  };
  useScanGun(c => addScanned(c), !!stock && !receipt && !paying);
  const setLine = (key, o) => setCart(c => c.map(x => (x.key === key ? { ...x, ...o } : x)));
  const reset = () => { setCart([]); setDisc(''); setDiscPct(false); setClient(null); setFresh(null); setCq(''); setLevel(1); setNote(''); setQuoteId(''); setPaying(false); };
  const hold = () => { if (!cart.length) return; saveHeld([...held, { at: new Date().toISOString(), cart, disc, discPct, clientId: client?.id || '', fresh, level, note, quoteId }]); reset(); notify('Sale put on hold'); };
  const resume = i => { const h = held[i]; if (cart.length) { notify('Colour or hold the current sale first', 'err'); return; } setCart(h.cart); setDisc(h.disc); setDiscPct(h.discPct); setClient((clients || []).find(c => c.id === h.clientId) || null); setFresh(h.fresh || null); setLevel(h.level); setNote(h.note); setQuoteId(h.quoteId || ''); saveHeld(held.filter((_, j) => j !== i)); setShowHeld(false); };
  const chooseClient = c => { setClient(c); setFresh(null); setCq(''); setLevel(c.level || 1); };

  // Opened from a quote: #/os/pos/quote/QT-2026-00001
  const quoteRef = route[0] === 'quote' ? route[1] : '';
  useEffect(() => {
    if (!quoteRef || !stock || !clients) return;
    api('/admin/quotes').then(l => {
      const x = l.find(y => y.id === quoteRef); window.location.hash = '#/os/pos';
      if (!x || x.status !== 'open') { notify('This quote is already closed.', 'err'); return; }
      setCart(x.lines.map((y, i) => ({ key: `${y.sku}-${i}`, sku: y.sku, qty: y.pack ? y.qty / y.pack : y.qty, pack: !!y.pack, disc: y.discount || '', pct: false })));
      setDisc(x.discount || ''); setDiscPct(false); setLevel(x.level || 1); setNote(x.note || ''); setQuoteId(x.id);
      const c = clients.find(y => y.id === x.customerId); setClient(c || null); setFresh(!c && x.phone ? { name: x.customer, phone: x.phone, source: 'walk_in', consent: false } : null);
    }).catch(e => notify(e.message, 'err'));
  }, [quoteRef, stock, clients]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const k = e => {
      if (receipt) return;
      if (e.key === 'F2') { e.preventDefault(); find.current?.focus(); }
      if (e.key === 'F4') { e.preventDefault(); hold(); }
      if (e.key === 'F9' && lines.length && !paying) { e.preventDefault(); setPaying(true); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });

  if (!stock || !till || !clients) return <div className="os-loading" />;
  const s = q.trim().toLowerCase();
  const typed = q.trim().match(/^(\d{1,4})\s*[*x×]\s*(.+)$/i);
  const shown = products.filter(p => !s || [p.name, p.nameAr, p.sku, p.category].join(' ').toLowerCase().includes(typed ? typed[2].toLowerCase() : s)).slice(0, 120);
  const cs = cq.trim().toLowerCase(), cd = digits(cq);
  const matches = cs ? clients.filter(c => c.name.toLowerCase().includes(cs) || (cd.length >= 3 && digits(c.phone).includes(cd))).slice(0, 6) : [];
  const customer = client ? { id: client.id, name: client.name, phone: client.phone } : fresh && digits(fresh.phone).length >= 8 ? fresh : null;
  const bodyLines = offline => lines.map(l => ({ sku: l.sku, qty: l.pieces, ...(l.pack ? { pack: true } : {}), ...(l.d ? { discount: l.d } : {}), ...(offline || (owner && l.price !== undefined && l.price !== '') ? { price: l.unit } : {}) }));

  // Without internet the sale is kept on this device with a temporary number and uploaded later.
  const offlineSale = (body, pay) => {
    const sale = queueSale({ ...body, lines: bodyLines(true) });
    let seller = {};
    try { seller = JSON.parse(localStorage.getItem('pl.os.seller') || '{}'); } catch { /* none saved yet */ }
    const rate = Number(seller.rate ?? 0) / 100, incl = seller.inclusive !== false;
    const split = g => { const net = rate ? (incl ? r2(g / (1 + rate)) : g) : g; return { net, vat: r2(incl ? g - net : g * rate) }; };
    const il = lines.map(l => ({ kind: 'item', sku: l.sku, name: l.r.name, desc: [l.r.color, l.r.size !== 'OS' ? l.r.size : ''].filter(Boolean).join(' · '), qty: l.pieces, unit: r2(l.unit), gross: l.gross, ...split(l.gross) }));
    const dAll = r2(lines.reduce((a, l) => a + l.d, 0) + saleDisc);
    if (dAll > 0) { const sp = split(dAll); il.push({ kind: 'discount', name: 'Discount', qty: 1, unit: -dAll, gross: -dAll, net: -sp.net, vat: -sp.vat }); }
    const net = r2(il.reduce((a, l) => a + l.net, 0)), vat = r2(il.reduce((a, l) => a + l.vat, 0));
    const pays = pay.payments.map(p => ({ ...p, name: till.accounts.find(a => a.id === p.account)?.name || '' }));
    const inv = { id: sale.id, offline: true, date: sale.at, payment: pays.length > 1 || pay.due > 0 ? 'split' : pays[0]?.method || 'credit', payments: pays, due: pay.due, customer: { name: customer?.name || '', phone: customer?.phone || '' }, lines: il, net, vat, gross: r2(net + vat), rate: Math.round(rate * 100), inclusive: incl, seller };
    setReceipt({ id: sale.id, offline: true, invoice: inv, change: pay.change, phone: customer?.phone });
    reset(); notify(`No internet: ${sale.id} saved on this device and will upload by itself`);
  };
  const charge = async pay => {
    const body = { lines: bodyLines(false), discount: saleDisc, location: loc, level, customer, payments: pay.payments, ...(pay.installments ? { installments: pay.installments } : {}), buyer: pay.buyer || {}, note, ...(quoteId ? { quoteId } : {}) };
    if (!navigator.onLine) { offlineSale(body, pay); return; }
    setBusy(true);
    try {
      const o = await api('/admin/pos', { method: 'POST', body });
      let inv = o.invoice;
      try { inv = await api(`/admin/invoices/${o.invoice.id}`); localStorage.setItem('pl.os.seller', JSON.stringify({ ...inv.seller, rate: inv.rate, inclusive: inv.inclusive })); } catch { /* print without the seller block */ }
      setReceipt({ id: o.id, invoice: inv, change: o.change || 0, phone: o.phone }); reset(); reload(); reloadClients(); notify(`${o.id} · ${inv.id} · ${egp2(o.total)}`);
    } catch (e) { if (e.offline) offlineSale(body, pay); else notify(e.message, 'err'); }
    setBusy(false);
  };
  const saveQuote = async () => {
    try {
      const x = await api('/admin/quotes', { method: 'POST', body: { lines: bodyLines(false), discount: saleDisc, level, customer: customer || {}, note } });
      reset(); notify(`${x.id} saved`); window.location.hash = `#/os/quotes/${x.id}`;
    } catch (e) { notify(e.message, 'err'); }
  };

  return (
    <div className="os-pos">
      <div className="os-pos-left">
        {!online && <p className="os-warn os-small">{queue.length ? `No internet: sales are saved on this device (${queue.length} waiting) and upload by themselves later.` : 'No internet: sales are saved on this device and upload by themselves later.'}</p>}
        <div className="os-head"><div><h1>Quick sale</h1><p className="os-muted">For a bouquet sold and handed over on the spot. For a date in the future, make a booking.</p></div>
          <div className="os-head-actions">
            {held.length > 0 && <button className="os-btn os-btn-ghost" onClick={() => setShowHeld(true)}>{`On hold (${held.length})`}</button>}
            
          </div></div>
        {online && !till.shift && <OpenShift notify={notify} done={reloadTill} />}
        <div className="os-pos-find">
          <form onSubmit={e => { e.preventDefault(); const code = typed ? typed[2] : q.trim(), n = typed ? Number(typed[1]) : 1; if (!code) return; if (findByCode(stock, code)) { addScanned(code, n); setQ(''); } else if (shown.length === 1 && shown[0].rows.length === 1) add(shown[0].rows[0], n); else if (shown.length === 1) setPick(shown[0]); else if (!shown.length) notify(`No item with barcode or SKU ${code}`, 'err'); }}><input ref={find} autoFocus data-scan="1" className="os-input os-input-lg" placeholder="Scan barcode, type SKU or style name" value={q} onChange={e => setQ(e.target.value)} /></form>
          <ScanButton keepOpen onScan={c => addScanned(c)} label="Camera" title="Scan items into the sale" className="os-btn os-btn-lg" />
        </div>
        <div className="os-pos-grid">
          {shown.map(p => (
            <button key={p.sku} className="os-pos-tile" onClick={() => (p.rows.length === 1 ? (floor(p.rows[0]) - used(p.rows[0].sku) > 0 ? add(p.rows[0]) : notify(`${p.name} is out of stock here`, 'err')) : setPick(p))}>
              <Thumb src={p.image} size={92} /><b>{p.name}</b><small>{`${p.sku} · ${egp2(priceOf(p))}`}</small>
              
            </button>
          ))}
        </div>
      </div>

      <aside className="os-pos-cart os-card">
        <div className="os-row-between"><h2>{quoteId ? `Sale from ${quoteId}` : 'Current sale'}</h2>{cart.length > 0 && <button className="os-link" onClick={reset}>Clear</button>}</div>
        {!lines.length ? <Empty>Nothing scanned yet.</Empty> : <div className="os-cart">{lines.map(l => (
          <div key={l.key} className="os-cartl">
            <div className="os-row-between"><div><b>{l.r.name}</b><small className="os-muted">{[l.r.color === 'Standard' ? '' : l.r.color, l.r.size === 'OS' ? '' : l.r.size].filter(Boolean).join(' · ')}</small></div><strong>{egp2(l.total)}</strong></div>
            <div className="os-cartc">
              <div className="os-qty"><button aria-label="Less" onClick={() => setLine(l.key, { qty: Math.max(1, (Number(l.qty) || 1) - 1) })}><Minus size={13} /></button><input type="number" min="1" inputMode="numeric" aria-label="Quantity" value={l.qty} onChange={e => setLine(l.key, { qty: e.target.value === '' ? '' : Math.max(0, +e.target.value) })} /><button aria-label="More" onClick={() => setLine(l.key, { qty: (Number(l.qty) || 0) + 1 })}><Plus size={13} /></button></div>
              {l.r.pack?.size > 1 && <button className={`os-unit ${l.pack ? 'on' : ''}`} onClick={() => setLine(l.key, { pack: !l.pack, qty: 1 })}>{l.pack ? `Carton of ${l.r.pack.size}` : 'Piece'}</button>}
              {owner ? <input className="os-input os-input-sm os-unitp" type="number" min="0" step="any" aria-label="Price" title="Price" value={l.price ?? r2(l.unit)} onChange={e => setLine(l.key, { price: e.target.value })} /> : <small className="os-muted">{`${egp2(l.unit)} each`}</small>}
              <Discount label="Item discount" value={l.disc} pct={l.pct} onChange={v => setLine(l.key, { disc: v })} onPct={() => setLine(l.key, { pct: !l.pct })} />
              <button className="os-ibtn" aria-label="Remove" onClick={() => setCart(c => c.filter(x => x.key !== l.key))}><Trash2 size={14} /></button>
            </div>
            {l.pieces > floor(l.r) && <small className="os-red-t">{`Only ${Math.max(0, floor(l.r))} in stock here`}</small>}
          </div>
        ))}</div>}

        <div className="os-pos-client">
          {client || fresh ? <div className="os-clientc">
            <div><b>{client?.name || 'New client'}</b>{client && <small>{client.phone}</small>}{client && client.level > 1 && <small>{LEVELS[client.level]}</small>}{client?.balance > 0 && <small className="os-red-t">{`Owes ${egp2(client.balance)}`}</small>}</div>
            <button className="os-ibtn" aria-label="Remove client" onClick={() => { setClient(null); setFresh(null); setLevel(1); }}><X size={15} /></button>
          </div> : <>
            <Field label="Client"><input className="os-input" value={cq} onChange={e => setCq(e.target.value)} placeholder="Name or mobile, optional" /></Field>
            {matches.length > 0 && <div className="os-pick-list">{matches.map(c => <button key={c.id} className="os-clientr" onClick={() => chooseClient(c)}><b>{c.name}</b><small>{c.phone}</small></button>)}</div>}
            {cs && <button className="os-link" onClick={() => setFresh({ name: cd.length >= 6 ? '' : cq.trim(), phone: cd.length >= 6 ? cd : '', source: 'walk_in', consent: false })}><UserPlus size={14} /> <span>New client</span></button>}
          </>}
          {fresh && <>
            <div className="os-grid2"><Field label="Name"><input className="os-input" value={fresh.name} onChange={e => setFresh({ ...fresh, name: e.target.value })} /></Field><Field label="Mobile"><input className="os-input" inputMode="tel" value={fresh.phone} onChange={e => setFresh({ ...fresh, phone: e.target.value })} /></Field></div>
            <Field label="How did they hear about us?"><select className="os-input" value={fresh.source} onChange={e => setFresh({ ...fresh, source: e.target.value })}>{Object.entries(SOURCE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <label className="os-check"><input type="checkbox" checked={fresh.consent} onChange={e => setFresh({ ...fresh, consent: e.target.checked })} /> <span>Agrees to WhatsApp updates</span></label>
          </>}
          {owner && <Field label="Price list"><div className="os-seg">{[1, 2, 3].map(n => <button key={n} className={level === n ? 'on' : ''} onClick={() => setLevel(n)}>{LEVELS[n]}</button>)}</div></Field>}
          <Field label="Note"><input className="os-input" value={note} onChange={e => setNote(e.target.value)} placeholder="Optional, saved with the sale" /></Field>
        </div>
        <div className="os-totals"><p><span>Subtotal</span><span>{egp2(subtotal)}</span></p><p><span>Discount on the sale</span><Discount label="Discount on the sale" value={disc} pct={discPct} onChange={setDisc} onPct={() => setDiscPct(!discPct)} /></p>{discPct && saleDisc > 0 && <p><span>Discount amount</span><span>{egp2(saleDisc)}</span></p>}<p className="t"><span>To pay</span><b>{egp2(total)}</b></p></div>
        <button className="os-btn os-btn-lg" disabled={!lines.length || lines.some(l => !l.pieces) || busy} onClick={() => setPaying(true)}>{`Pay · ${egp2(total)}`}</button>
        <div className="os-cartb"><button className="os-btn os-btn-ghost" disabled={!lines.length} onClick={hold}><PauseCircle size={15} /> <span>Hold</span></button><button className="os-btn os-btn-ghost" disabled={!lines.length || !online} onClick={saveQuote}><FileText size={15} /> <span>Save as quote</span></button></div>
      </aside>

      {pick && (
        <Modal title={pick.name} onClose={() => setPick(null)}>
          <p className="os-muted">Tap an option to add it. Numbers show what is in stock here.</p>
          {[...new Set(pick.rows.map(r => r.color))].map(color => <div key={color} className="os-pick"><p><b>{color}</b></p><div className="os-pick-sizes">{pick.rows.filter(r => r.color === color).map(r => { const f = floor(r) - used(r.sku); return <button key={r.sku} disabled={f <= 0} onClick={() => add(r)}><b>{r.size === 'OS' ? 'Add' : r.size}</b><small>{Math.max(0, f)}</small></button>; })}</div></div>)}
        </Modal>
      )}
      {showHeld && <Modal title="Sales on hold" onClose={() => setShowHeld(false)}>{held.length ? held.map((h, i) => <div key={h.at} className="os-line"><div><b>{`${h.cart.length} items`}</b><small>{dateTime(h.at)}{h.note ? ` · ${h.note}` : ''}</small></div><button className="os-btn os-btn-sm" onClick={() => resume(i)}>Continue</button><button className="os-ibtn" aria-label="Remove" onClick={() => saveHeld(held.filter((_, j) => j !== i))}><Trash2 size={14} /></button></div>) : <Empty>Nothing on hold.</Empty>}</Modal>}
      {paying && <PayModal total={total} customer={customer} balance={client?.balance || 0} till={till} busy={busy} onClose={() => setPaying(false)} onPay={charge} />}
      {receipt && (
        <Modal title={receipt.offline ? `Sale ${receipt.id} · saved on this device` : `Sale ${receipt.id} · ${receipt.invoice?.id || ''}`} onClose={() => setReceipt(null)} actions={<>{!STATIC && receipt.invoice && <>
          <button className="os-btn os-btn-ghost" onClick={() => printNow(<ReceiptDoc inv={receipt.invoice} />, receiptPage(receipt.invoice))}><Printer size={15} /> <span>Receipt 80 mm</span></button>
          {!receipt.offline && <button className="os-btn os-btn-ghost" onClick={() => printNow(<InvoiceDoc inv={receipt.invoice} />, 'A4')}><Printer size={15} /> <span>A4 invoice or PDF</span></button>}
          <a className="os-btn os-btn-ghost" target="_blank" rel="noreferrer" href={waLink(receipt.phone, invoiceText(receipt.invoice))}><MessageCircle size={15} /> <span>WhatsApp</span></a></>}
          <button className="os-btn" autoFocus onClick={() => setReceipt(null)}>New sale</button></>}>
          {receipt.change > 0 && <p className="os-change"><span>Change for the client</span><b>{egp2(receipt.change)}</b></p>}
          <div className="os-preview" data-notr><ReceiptDoc inv={receipt.invoice} /></div>
          {receipt.offline && <p className="os-warn os-small">Made without internet. It uploads by itself when the connection is back; the invoice number is given then and can be printed from Invoices.</p>}
        </Modal>
      )}
    </div>
  );
}

function OpenShift({ notify, done }) {
  const [v, setV] = useState('');
  const [info] = useData('/admin/shift');
  const go = async (path, body) => { try { await api(path, { method: 'POST', body }); notify('Shift open'); done(); } catch (e) { notify(e.message, 'err'); } };
  return <div className="os-shiftbar"><div><b>Your shift is not open</b><small>Sales still work, but cash is counted per shift.</small></div>
    {info?.last && <button className="os-btn os-btn-ghost" onClick={() => go('/admin/shift/reopen', { id: info.last.id })}>Carry on the last shift</button>}
    <input className="os-input" type="number" min="0" inputMode="decimal" placeholder="Cash in the drawer" value={v} onChange={e => setV(e.target.value)} /><button className="os-btn" onClick={() => go('/admin/shift/open', { opening: Number(v) || 0 })}>Open shift</button></div>;
}

function PayModal({ total, customer, balance, till, busy, onClose, onPay }) {
  const [mode, setMode] = useState('cash');
  const [amt, setAmt] = useState({ cash: '', card: '', instapay: '', wallet: '' });
  const [info, setInfo] = useState(() => Object.fromEntries(['card', 'instapay', 'wallet'].map(m => { const l = till.accounts.filter(a => a.method === m); return [m, { account: l.length === 1 ? l[0].id : '', payer: '', ref: '' }]; })));
  const [plan, setPlan] = useState({ on: false, count: 3, first: dayPlus(30), every: 30 });
  const [buyer, setBuyer] = useState({ on: false, name: '', taxNo: '' });
  const setI = (m, o) => setInfo(x => ({ ...x, [m]: { ...x[m], ...o } }));
  // One way of paying covers the whole total; "Split" lets each part be typed; "On account" pays nothing now.
  const parts = mode === 'split' ? Object.entries(amt).map(([method, v]) => ({ method, amount: r2(v) })).filter(p => p.amount > 0) : mode === 'credit' ? [] : mode === 'cash' ? [{ method: 'cash', amount: amt.cash === '' ? total : r2(amt.cash) }] : [{ method: mode, amount: total }];
  const other = r2(parts.filter(p => p.method !== 'cash').reduce((a, p) => a + p.amount, 0)), cash = r2(parts.filter(p => p.method === 'cash').reduce((a, p) => a + p.amount, 0));
  const due = Math.max(0, r2(total - other - cash)), change = Math.max(0, r2(cash - Math.max(0, total - other)));
  const noAccount = parts.some(p => p.method !== 'cash' && !info[p.method].account);
  const problem = other > total + 0.01 ? 'Card and transfer payments are more than the total.' : noAccount ? 'Choose the account the money went into.' : due > 0 && !customer ? 'A sale on account needs a client. Close this and choose the client.' : '';
  const pay = () => onPay({ payments: parts.map(p => (p.method === 'cash' ? p : { ...p, ...info[p.method] })), due, change, installments: due > 0 && plan.on ? { count: plan.count, first: plan.first, every: plan.every } : null, buyer: buyer.on ? buyer : null });
  return (
    <Modal title={`To pay ${egp2(total)}`} onClose={onClose} actions={<button className="os-btn os-btn-lg" disabled={!!problem || busy} onClick={pay}>{busy ? 'Saving' : due > 0 ? `Colour · ${egp2(due)} on account` : 'Colour the sale'}</button>}>
      <div className="os-seg os-payseg">{[...Object.entries(METHOD), ['split', 'Split'], ['credit', 'On account']].map(([k, l]) => <button key={k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{l}</button>)}</div>
      {mode === 'cash' && <>
        <Field label="Cash received"><input autoFocus className="os-input os-input-lg" type="number" min="0" step="any" inputMode="decimal" placeholder={String(total)} value={amt.cash} onChange={e => setAmt({ ...amt, cash: e.target.value })} onKeyDown={e => { if (e.key === 'Enter' && !problem && !busy) pay(); }} /></Field>
        <div className="os-chips">{[...new Set([total, ...[50, 100, 200, 500, 1000].map(n => Math.ceil(total / n) * n)])].slice(0, 6).map(n => <button key={n} onClick={() => setAmt({ ...amt, cash: String(n) })}>{egp2(n)}</button>)}</div>
      </>}
      {mode === 'split' && <div className="os-grid2">{Object.entries(METHOD).map(([k, l]) => <Field key={k} label={l}><input className="os-input" type="number" min="0" step="any" inputMode="decimal" placeholder="0" value={amt[k]} onChange={e => setAmt({ ...amt, [k]: e.target.value })} /></Field>)}</div>}
      {parts.filter(p => p.method !== 'cash').map(p => (
        <div key={p.method} className="os-paybox">
          <h4>{`${METHOD[p.method]} · ${egp2(p.amount)}`}</h4>
          <AccountPick method={p.method} accounts={till.accounts} value={info[p.method].account} onChange={v => setI(p.method, { account: v })} />
          <div className="os-grid2">{p.method !== 'card' && <Field label="Sent from (name or number)"><input className="os-input" value={info[p.method].payer} onChange={e => setI(p.method, { payer: e.target.value })} /></Field>}<Field label={p.method === 'card' ? 'Last 4 digits or slip number' : 'Transaction number'}><input className="os-input" value={info[p.method].ref} onChange={e => setI(p.method, { ref: e.target.value })} placeholder="Optional" /></Field></div>
        </div>
      ))}
      {change > 0 && <p className="os-change"><span>Change for the client</span><b>{egp2(change)}</b></p>}
      {due > 0 && <div className="os-paybox">
        <h4>{`${egp2(due)} stays on account`}</h4>
        {balance > 0 && <p className="os-red-t os-small">{`The client already owes ${egp2(balance)}`}</p>}
        <label className="os-check"><input type="checkbox" checked={plan.on} onChange={e => setPlan({ ...plan, on: e.target.checked })} /> <span>Pay it in installments</span></label>
        {plan.on && <><div className="os-grid3"><Field label="Installments"><input className="os-input" type="number" min="1" max="36" value={plan.count} onChange={e => setPlan({ ...plan, count: Math.max(1, +e.target.value || 1) })} /></Field><Field label="First one on"><input className="os-input" type="date" value={plan.first} onChange={e => setPlan({ ...plan, first: e.target.value })} /></Field><Field label="Every"><select className="os-input" value={plan.every} onChange={e => setPlan({ ...plan, every: +e.target.value })}><option value={7}>Week</option><option value={15}>15 days</option><option value={30}>30 days</option></select></Field></div><p className="os-muted">{`${plan.count} installments of about ${egp2(due / plan.count)}`}</p></>}
      </div>}
      <label className="os-check"><input type="checkbox" checked={buyer.on} onChange={e => setBuyer({ ...buyer, on: e.target.checked })} /> <span>Tax invoice in a company’s name</span></label>
      {buyer.on && <div className="os-grid2"><Field label="Company name"><input className="os-input" value={buyer.name} onChange={e => setBuyer({ ...buyer, name: e.target.value })} /></Field><Field label="Its tax number"><input className="os-input" value={buyer.taxNo} onChange={e => setBuyer({ ...buyer, taxNo: e.target.value })} placeholder="000-000-000" /></Field></div>}
      {problem && <p className="os-warn os-small">{problem}</p>}
    </Modal>
  );
}
export { QuoteDoc, PAY };
