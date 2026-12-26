import { useMemo, useState } from 'react';
import { Package, Plus, Printer, MessageCircle, ArrowRight, AlertTriangle, Truck } from 'lucide-react';
import { api, egp, num, dateTime, ago, shortDate, STATIC } from '../lib/api.js';
import { useData, Badge, Stat, Thumb, Drawer, Bars, Empty, Field, Modal, SOURCE, PAY } from './ui.jsx';


/* ------------------------------------------------------------------ Returns */
export function Returns({ notify }) {
  const [list, reload] = useData('/admin/returns');
  const [orders] = useData('/admin/orders');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ orderId: '', type: 'exchange', reason: 'Different from the photo', restock: false, qtys: {}, refundAccount: '1101' });
  const [till] = useData('/admin/till');
  if (!list || !orders) return <div className="os-loading" />;
  const order = orders.find(o => o.id === f.orderId.trim().toUpperCase());
  const age = order ? Math.floor((Date.now() - new Date(order.createdAt)) / 86400000) : 0;
  const reasons = {};
  for (const r of list) reasons[r.reason] = (reasons[r.reason] || 0) + 1;
  const save = async () => {
    try { const r = await api('/admin/returns', { method: 'POST', body: { ...f, qtys: Object.fromEntries(order.lines.map((l, i) => [i, f.qtys[i] ?? l.qty - (l.returned || 0)])), orderId: order.id } }); notify(r.creditNoteId ? `Refund recorded · credit note ${r.creditNoteId}` : 'Exchange recorded and stock updated'); setOpen(false); reload(); }
    catch (e) { notify(e.message, 'err'); }
  };
  return (
    <>
      <div className="os-head"><div><h1>Returns and exchanges</h1><p className="os-muted">Record what came back and why. A refund issues a credit note.</p></div><button className="os-btn" onClick={() => setOpen(true)}><Plus size={15} /> New return</button></div>
      <div className="os-stats">
        <Stat label="Returns logged" value={list.length} />
        <Stat label="Exchanges" value={list.filter(r => r.type === 'exchange').length} sub="kept the sale" />
        <Stat label="Refunds" value={list.filter(r => r.type === 'refund').length} />
        <Stat label="Top reason" value={Object.entries(reasons).sort((a, b) => b[1] - a[1])[0]?.[0] || '—'} />
      </div>
      <section className="os-card os-flush">
        <table className="os-table"><thead><tr><th>Return</th><th>Order</th><th>Date</th><th>Type</th><th>Reason</th><th>Items</th><th>Restocked</th><th>Credit note</th></tr></thead>
          <tbody>{list.map(r => <tr key={r.id}><td><b>{r.id}</b></td><td><a className="os-link" href={`#/os/orders/${r.orderId}`}>{r.orderId}</a></td><td>{dateTime(r.createdAt)}</td><td><Badge tone={r.type === 'exchange' ? 'green' : 'amber'}>{r.type === 'exchange' ? 'Exchange' : 'Refund'}</Badge></td><td>{r.reason}</td><td>{r.lines.map(l => l.sku).join(', ')}</td><td>{r.restock ? 'Yes' : 'No'}</td><td>{r.creditNoteId ? <a className="os-link mono" href={`#/os/invoices/credit/${r.creditNoteId}`}>{r.creditNoteId}</a> : '—'}{r.amount ? <small>{egp(r.amount)}</small> : null}</td></tr>)}</tbody></table>
        {!list.length && <Empty>No returns yet.</Empty>}
      </section>
      {open && (
        <Modal title="New return or exchange" onClose={() => setOpen(false)} actions={<button className="os-btn" disabled={!order || order.status !== 'completed' || age > 14} onClick={save}>Record</button>}>
          <Field label="Order number"><input className="os-input" value={f.orderId} onChange={e => setF({ ...f, orderId: e.target.value, qtys: {} })} placeholder="RG-1001" /></Field>
          {f.orderId && !order && <p className="os-warn">No order with that number.</p>}
          {order && <div className="os-block">
            <p><b>{order.customer}</b> · {dateTime(order.createdAt)} · <Badge status={order.status} /></p>
            {age > 14 && <p className="os-warn"><AlertTriangle size={14} /> {age} days old, outside the 14-day policy. Manager approval needed.</p>}
            <p className="os-muted">How many of each are coming back?</p>
            {order.lines.map((l, i) => { const left = l.qty - (l.returned || 0); return <div key={i} className="os-line"><div><b>{l.name}</b><small>{[l.color, l.size === 'OS' ? '' : l.size].filter(Boolean).join(' · ')}</small></div><input className="os-input os-input-sm" type="number" min="0" max={left} disabled={!left} aria-label="Pieces coming back" value={f.qtys[i] ?? left} onChange={e => setF({ ...f, qtys: { ...f.qtys, [i]: Math.max(0, Math.min(left, +e.target.value || 0)) } })} /><span>{`of ${left}`}</span></div>; })}
          </div>}
          <div className="os-grid2">
            <Field label="Type"><select className="os-input" value={f.type} onChange={e => setF({ ...f, type: e.target.value })}><option value="exchange">Exchange</option><option value="refund">Refund</option></select></Field>
            <Field label="Reason"><select className="os-input" value={f.reason} onChange={e => setF({ ...f, reason: e.target.value })}>{['Different from the photo', 'Arrived damaged', 'Arrived late', 'Changed mind', 'Occasion cancelled'].map(r => <option key={r}>{r}</option>)}</select></Field>
            {f.type === 'refund' && <Field label="Money goes back from" hint="A credit note is issued for the refund"><select className="os-input" value={f.refundAccount} onChange={e => setF({ ...f, refundAccount: e.target.value })}><option value="1101">Studio till (cash)</option>{(till?.accounts || []).map(a => <option key={a.id} value={a.gl}>{a.name}</option>)}<option value="1120">Bank transfer</option><option value="1200">Kept as credit for the client</option></select></Field>}
          </div>
        </Modal>
      )}
    </>
  );
}
