import { useState } from 'react';
import { Printer, Wallet, FilePlus2, Pencil, Plus } from 'lucide-react';
import { api, dateTime } from '../lib/api.js';
import { useData, Badge, Drawer, Empty, Field, Modal } from './ui.jsx';
import { printNow, money } from './print.jsx';

const day = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// One supplier's account: what we owe, their bills, our payments and the full statement.
export function SupplierDrawer({ id, notify, close, onChange }) {
  const [d, reload] = useData(`/admin/suppliers/${id}`, [id]);
  const [money0] = useData('/admin/money?kind=supplier_payment');
  const [acc] = useData('/admin/accounting/accounts');
  const [tab, setTab] = useState('statement');
  const [pay, setPay] = useState(null);
  const [bill, setBill] = useState(null);
  const [edit, setEdit] = useState(null);
  if (!d) return <Drawer wide title="Supplier" onClose={close}><div className="os-loading" /></Drawer>;
  const s = d.supplier;
  const cash = money0?.cash || [];
  const refresh = () => { reload(); onChange?.(); };
  const doPay = async () => { try { const x = await api('/admin/money/supplier_payment', { method: 'POST', body: { ...pay, supplierId: s.id, amount: Number(pay.amount) } }); notify(`${x.id} recorded`); setPay(null); refresh(); } catch (e) { notify(e.message, 'err'); } };
  const doBill = async () => {
    try {
      const x = await api('/admin/bills', { method: 'POST', body: { supplierId: s.id, supplierRef: bill.ref, date: bill.date, memo: bill.memo, lines: bill.lines.map(l => ({ name: l.name, qty: Number(l.qty) || 1, unit: Number(l.unit) || 0, vat: s.vat === false ? 0 : Math.round((Number(l.qty) || 1) * (Number(l.unit) || 0) * (Number(bill.rate) || 0)) / 100, account: l.account })) } });
      notify(`${x.id} recorded`); setBill(null); refresh();
    } catch (e) { notify(e.message, 'err'); }
  };
  const doEdit = async () => { try { await api(`/admin/suppliers/${s.id}`, { method: 'PATCH', body: edit }); notify('Supplier saved'); setEdit(null); refresh(); } catch (e) { notify(e.message, 'err'); } };
  const statementDoc = (
    <article className="inv"><header className="inv-head"><div><b className="inv-brand">Rana Gaber</b></div><div className="inv-title"><h1>Supplier statement<span dir="rtl">كشف حساب مورد</span></h1><p><b>{s.name}</b>{s.taxNo ? <><br />Tax no. {s.taxNo}</> : null}<br />Balance we owe: EGP {money(d.balance)}</p></div></header>
      <table className="os-table"><thead><tr><th>Date</th><th>Document</th><th>Description</th><th className="r">We paid</th><th className="r">Billed</th><th className="r">We owe</th></tr></thead>
        <tbody>{d.statement.rows.map((r, i) => <tr key={i}><td>{day(r.date)}</td><td>{r.ref}</td><td>{r.memo}</td><td className="r">{r.debit ? money(r.debit) : ''}</td><td className="r">{r.credit ? money(r.credit) : ''}</td><td className="r">{money(r.balance)}</td></tr>)}</tbody></table></article>
  );
  return (
    <Drawer wide title={s.name} sub={`${s.id} · ${s.country || ''}${s.taxNo ? ` · tax no. ${s.taxNo}` : ''}`} onClose={close}
      actions={<>
        <button className="os-btn" onClick={() => setPay({ amount: d.balance > 0 ? d.balance : '', account: cash[0]?.code || '1120', reference: '', note: '', date: new Date().toISOString().slice(0, 10) })}><Wallet size={15} /> Pay supplier</button>
        <button className="os-btn os-btn-ghost" onClick={() => setBill({ ref: '', date: new Date().toISOString().slice(0, 10), memo: '', rate: 14, lines: [{ name: '', qty: 1, unit: '', account: '1300' }] })}><FilePlus2 size={15} /> Record a bill</button>
        <button className="os-btn os-btn-ghost" onClick={() => printNow(statementDoc)}><Printer size={15} /> Statement</button>
        <button className="os-btn os-btn-ghost" onClick={() => setEdit({ name: s.name, contact: s.contact || '', phone: s.phone || '', email: s.email || '', taxNo: s.taxNo || '', address: s.address || '', terms: s.terms || '', leadDays: s.leadDays, payDays: s.payDays ?? 0, vat: s.vat !== false })}><Pencil size={15} /> Edit</button>
      </>}>
      <div className="os-stats">
        <div className="os-stat"><p>We owe</p><strong className={d.balance > 0 ? 'os-red-t' : ''}>EGP {money(d.balance)}</strong></div>
        <div className="os-stat"><p>Bills</p><strong>{d.bills.length}</strong><span>{d.bills.filter(b => b.status === 'open' || b.status === 'part_paid').length} to pay</span></div>
        <div className="os-stat"><p>Paid in total</p><strong>EGP {money(d.payments.filter(p => p.status !== 'void').reduce((a, p) => a + p.amount, 0))}</strong></div>
      </div>
      <div className="os-tabs">{[['statement', 'Statement'], ['bills', 'Bills'], ['payments', 'Payments'], ['orders', 'Purchase orders']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'statement' && (d.statement.rows.length ? (
        <table className="os-table"><thead><tr><th>Date</th><th>Document</th><th>Description</th><th className="r">We paid</th><th className="r">Billed</th><th className="r">We owe</th></tr></thead>
          <tbody>{d.statement.rows.map((r, i) => <tr key={i}><td>{day(r.date)}</td><td className="mono"><a className="os-link" href={`#/os/accounting/journal/${r.entry}`}>{r.ref}</a></td><td>{r.memo}</td><td className="r">{r.debit ? money(r.debit) : ''}</td><td className="r">{r.credit ? money(r.credit) : ''}</td><td className="r">{money(r.balance)}</td></tr>)}</tbody></table>
      ) : <Empty>No bills or payments yet.</Empty>)}
      {tab === 'bills' && (d.bills.length ? (
        <table className="os-table"><thead><tr><th>Bill</th><th>Date</th><th>Their number</th><th>Due</th><th className="r">Total</th><th>Status</th></tr></thead>
          <tbody>{d.bills.map(b => <tr key={b.id} className="click" onClick={() => { window.location.hash = `#/os/invoices/bills/${b.id}`; }}><td className="mono"><b>{b.id}</b><small>{b.poId}</small></td><td>{day(b.date)}</td><td>{b.supplierRef || '—'}</td><td className={b.status !== 'paid' && new Date(b.due) < new Date() ? 'os-red-t' : ''}>{day(b.due)}</td><td className="r">{money(b.total)}</td><td><Badge tone={b.status === 'paid' ? 'green' : b.status === 'void' ? 'grey' : b.status === 'part_paid' ? 'amber' : 'red'}>{{ paid: 'Paid', part_paid: 'Part paid', open: 'To pay', void: 'Reversed' }[b.status]}</Badge></td></tr>)}</tbody></table>
      ) : <Empty>No bills yet. Receiving a purchase order records one.</Empty>)}
      {tab === 'payments' && (d.payments.length ? (
        <table className="os-table"><thead><tr><th>Payment</th><th>Date</th><th>From</th><th>Reference</th><th className="r">Amount</th></tr></thead>
          <tbody>{d.payments.map(p => <tr key={p.id}><td className="mono"><b>{p.id}</b>{p.status === 'void' && <small className="os-red-t">reversed</small>}</td><td>{day(p.date)}</td><td>{cash.find(c => c.code === p.account)?.name || p.account}</td><td>{p.reference || p.note}</td><td className="r">{money(p.amount)}</td></tr>)}</tbody></table>
      ) : <Empty>No payments yet.</Empty>)}
      {tab === 'orders' && (d.orders.length ? (
        <table className="os-table"><thead><tr><th>PO</th><th>Created</th><th>Status</th><th className="r">Value</th></tr></thead>
          <tbody>{d.orders.map(p => <tr key={p.id}><td className="mono">{p.id}</td><td>{dateTime(p.createdAt)}</td><td><Badge status={p.status} /></td><td className="r">{money(p.lines.reduce((a, l) => a + l.qty * l.cost, 0))}</td></tr>)}</tbody></table>
      ) : <Empty>No purchase orders yet.</Empty>)}

      {pay && (
        <Modal title={`Pay ${s.name}`} onClose={() => setPay(null)} actions={<button className="os-btn" disabled={!(Number(pay.amount) > 0)} onClick={doPay}>Record payment</button>}>
          <div className="os-grid2">
            <Field label="Amount (EGP)" hint={`We owe EGP ${money(d.balance)}`}><input className="os-input" type="number" min="0" step="0.01" autoFocus value={pay.amount} onChange={e => setPay({ ...pay, amount: e.target.value })} /></Field>
            <Field label="Date"><input className="os-input" type="date" value={pay.date} onChange={e => setPay({ ...pay, date: e.target.value })} /></Field>
            <Field label="Paid from"><select className="os-input" value={pay.account} onChange={e => setPay({ ...pay, account: e.target.value })}>{cash.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></Field>
            <Field label="Transfer or cheque number"><input className="os-input" value={pay.reference} onChange={e => setPay({ ...pay, reference: e.target.value })} /></Field>
          </div>
          <Field label="Note"><input className="os-input" value={pay.note} onChange={e => setPay({ ...pay, note: e.target.value })} /></Field>
        </Modal>
      )}
      {bill && (
        <Modal title={`Bill from ${s.name}`} onClose={() => setBill(null)} actions={<button className="os-btn" disabled={!bill.lines.some(l => Number(l.unit) > 0)} onClick={doBill}>Record bill</button>}>
          <p className="os-muted os-small">For goods received outside a purchase order, or services (transport, customs, installation work).</p>
          <div className="os-grid2">
            <Field label="Their invoice number"><input className="os-input" value={bill.ref} onChange={e => setBill({ ...bill, ref: e.target.value })} /></Field>
            <Field label="Date"><input className="os-input" type="date" value={bill.date} onChange={e => setBill({ ...bill, date: e.target.value })} /></Field>
          </div>
          {bill.lines.map((l, i) => (
            <div key={i} className="os-bill-row">
              <input className="os-input" placeholder="What" value={l.name} onChange={e => setBill({ ...bill, lines: bill.lines.map((x, j) => j === i ? { ...x, name: e.target.value } : x) })} />
              <input className="os-input" type="number" min="1" placeholder="Qty" value={l.qty} onChange={e => setBill({ ...bill, lines: bill.lines.map((x, j) => j === i ? { ...x, qty: e.target.value } : x) })} />
              <input className="os-input" type="number" min="0" step="0.01" placeholder="Unit price before VAT" value={l.unit} onChange={e => setBill({ ...bill, lines: bill.lines.map((x, j) => j === i ? { ...x, unit: e.target.value } : x) })} />
              <select className="os-input" value={l.account} onChange={e => setBill({ ...bill, lines: bill.lines.map((x, j) => j === i ? { ...x, account: e.target.value } : x) })}>{(acc?.accounts || []).filter(a => a.active !== false && (a.code === '1300' || a.code === '1500' || a.type === 'expense')).map(a => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</select>
            </div>
          ))}
          <button className="os-link" onClick={() => setBill({ ...bill, lines: [...bill.lines, { name: '', qty: 1, unit: '', account: '1300' }] })}><Plus size={13} /> Add a line</button>
          <p className="os-muted os-small">{s.vat === false ? 'This supplier does not charge VAT.' : `VAT ${bill.rate}% is added on top.`} Total EGP {money(bill.lines.reduce((a, l) => a + (Number(l.qty) || 1) * (Number(l.unit) || 0), 0) * (s.vat === false ? 1 : 1 + bill.rate / 100))}</p>
        </Modal>
      )}
      {edit && (
        <Modal title={`Edit ${s.name}`} onClose={() => setEdit(null)} actions={<button className="os-btn" onClick={doEdit}>Save</button>}>
          <div className="os-grid2">
            {[['name', 'Name'], ['contact', 'Contact person'], ['phone', 'Phone'], ['email', 'Email'], ['taxNo', 'Tax number'], ['address', 'Address'], ['terms', 'Payment terms']].map(([k, l]) => <Field key={k} label={l}><input className="os-input" value={edit[k]} onChange={e => setEdit({ ...edit, [k]: e.target.value })} /></Field>)}
            <Field label="Lead time (days)"><input className="os-input" type="number" value={edit.leadDays} onChange={e => setEdit({ ...edit, leadDays: e.target.value })} /></Field>
            <Field label="Pay within (days)"><input className="os-input" type="number" value={edit.payDays} onChange={e => setEdit({ ...edit, payDays: e.target.value })} /></Field>
          </div>
          <label className="os-check"><input type="checkbox" checked={edit.vat} onChange={e => setEdit({ ...edit, vat: e.target.checked })} /> Charges VAT on its invoices</label>
        </Modal>
      )}
    </Drawer>
  );
}
