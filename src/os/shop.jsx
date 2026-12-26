// Studio screens around the till: shifts and drawer, quotes, credit and installments,
// cash boxes, analytics and advice, prices with cartons and Excel.
import { useMemo, useState } from 'react';
import { Printer, MessageCircle, Plus, Upload, Download, Search, Trash2 } from 'lucide-react';
import { api, dateTime, shortDate, num } from '../lib/api.js';
import { useData, Badge, Stat, Drawer, Empty, Field, Modal, HBars } from './ui.jsx';
import { AccountPick, LEVELS, METHOD, egp2, waLink, r2 } from './till.jsx';
import { printNow, QuoteDoc, ShiftDoc, MoneyReceiptDoc, money } from './print.jsx';

const isOwner = u => ['owner', 'developer'].includes(u?.role);
const cairoDay = (n = 0) => new Date(Date.now() - n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });

/* ------------------------------------------------------------------ Shift */
export function Shift({ notify, user }) {
  const [d, reload] = useData('/admin/shift');
  const [opening, setOpening] = useState('');
  const [counted, setCounted] = useState('');
  const [note, setNote] = useState('');
  const [mv, setMv] = useState(null);
  const [ask, setAsk] = useState(false);
  if (!d) return <div className="os-loading" />;
  const go = async (path, body, msg) => { try { const r = await api(path, { method: 'POST', body }); notify(msg); reload(); return r; } catch (e) { notify(e.message, 'err'); return null; } };
  const s = d.shift, t = s?.totals;
  const close = async () => { const r = await go('/admin/shift/close', { counted, note }, 'Shift closed'); setAsk(false); if (r) { setCounted(''); setNote(''); printNow(<ShiftDoc s={r} />, '80mm 190mm'); } };
  return (
    <>
      <div className="os-head"><div><h1>Shift and drawer</h1><p className="os-muted">Each cashier opens with the cash in the drawer, and counts it when closing.</p></div>
        {s && <div className="os-head-actions"><button className="os-btn os-btn-ghost" onClick={() => setMv({ kind: 'out', amount: '', note: '', expenseAccount: d.expenseAccounts[0]?.code })}>Money in or out</button><button className="os-btn" onClick={() => setAsk(true)}>Close the shift</button></div>}</div>
      {!s ? (
        <section className="os-card os-narrow">
          {d.last && <div className="os-paybox"><h4>{`Your last shift closed ${dateTime(d.last.closedAt)}`}</h4><p className="os-muted">Closed by mistake, or the day is not over? Carry on with the same drawer.</p><button className="os-btn" onClick={() => go('/admin/shift/reopen', { id: d.last.id }, 'Same shift, carry on')}>Carry on the last shift</button></div>}
          <h2>Open a new shift</h2>
          <Field label="Cash in the drawer now"><input className="os-input os-input-lg" type="number" min="0" inputMode="decimal" value={opening} onChange={e => setOpening(e.target.value)} placeholder="0" /></Field>
          <button className="os-btn os-btn-lg" onClick={() => go('/admin/shift/open', { opening: Number(opening) || 0 }, 'Shift open')}>Open shift</button>
        </section>
      ) : (
        <>
          <div className="os-stats">
            <Stat label="Should be in the drawer" value={egp2(t.expected)} sub={`${s.id} · since ${dateTime(s.openedAt)}`} />
            <Stat label="Sales this shift" value={egp2(t.sales)} sub={`${t.orders} sales`} />
            <Stat label="Cash sales" value={egp2(t.cashSales)} />
            <Stat label="Card and transfers" value={egp2(Object.entries(t.byMethod).filter(([k]) => k !== 'cash').reduce((a, [, v]) => a + v, 0))} />
            <Stat label="On account" value={egp2(t.credit)} />
          </div>
          <section className="os-card os-flush"><div className="os-card-head"><h2>Drawer movements</h2></div>
            {d.moves.length ? <table className="os-table"><tbody>{d.moves.map(m => <tr key={m.id}><td><b>{m.id}</b><small>{dateTime(m.at)}</small></td><td>{{ expense: 'Expense', transfer: m.out ? 'Moved to the safe' : 'Added from the safe', client_receipt: 'Client payment' }[m.kind]}</td><td>{m.note}</td><td className={`r ${m.out ? 'os-red-t' : 'os-green-t'}`}>{`${m.out ? '−' : '+'}${egp2(m.amount)}`}</td></tr>)}</tbody></table> : <Empty>No money in or out besides sales.</Empty>}
          </section>
        </>
      )}
      <section className="os-card os-flush"><div className="os-card-head"><h2>Shifts</h2></div>
        <table className="os-table"><thead><tr><th>Shift</th><th>Cashier</th><th>Opened</th><th>Closed</th><th className="r">Sales</th><th className="r">Expected</th><th className="r">Counted</th><th className="r">Difference</th><th /></tr></thead>
          <tbody>{d.list.map(x => <tr key={x.id}><td><b>{x.id}</b></td><td data-notr>{x.user}</td><td>{dateTime(x.openedAt)}</td><td>{x.closedAt ? dateTime(x.closedAt) : <Badge tone="green">Open</Badge>}</td><td className="r">{egp2(x.totals.sales)}</td><td className="r">{egp2(x.totals.expected)}</td><td className="r">{x.closedAt ? egp2(x.counted) : '—'}</td><td className={`r ${x.diff < 0 ? 'os-red-t' : x.diff > 0 ? 'os-amber-t' : ''}`}>{x.closedAt ? egp2(x.diff) : '—'}</td><td><button className="os-ibtn" aria-label="Print" onClick={() => printNow(<ShiftDoc s={x} />, '80mm 190mm')}><Printer size={15} /></button></td></tr>)}</tbody></table>
        {!d.list.length && <Empty>No shifts yet.</Empty>}
      </section>
      {mv && <Modal title="Money in or out" onClose={() => setMv(null)} actions={<button className="os-btn" disabled={!(Number(mv.amount) > 0)} onClick={async () => { if (await go('/admin/shift/move', mv, 'Recorded')) setMv(null); }}>Record</button>}>
        <div className="os-seg">{[['out', 'To the safe'], ['in', 'From the safe'], ['expense', 'Expense']].map(([k, l]) => <button key={k} className={mv.kind === k ? 'on' : ''} onClick={() => setMv({ ...mv, kind: k })}>{l}</button>)}</div>
        <Field label="Amount"><input autoFocus className="os-input" type="number" min="0" step="any" inputMode="decimal" value={mv.amount} onChange={e => setMv({ ...mv, amount: e.target.value })} /></Field>
        {mv.kind === 'expense' && <Field label="What for"><select className="os-input" value={mv.expenseAccount} onChange={e => setMv({ ...mv, expenseAccount: e.target.value })}>{d.expenseAccounts.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}</select></Field>}
        <Field label="Note"><input className="os-input" value={mv.note} onChange={e => setMv({ ...mv, note: e.target.value })} /></Field>
      </Modal>}
      {ask && <Modal title="Close the shift" onClose={() => setAsk(false)} actions={<button className="os-btn" disabled={counted === ''} onClick={close}>Close and print</button>}>
        <Field label="Cash counted in the drawer"><input autoFocus className="os-input os-input-lg" type="number" min="0" step="any" inputMode="decimal" value={counted} onChange={e => setCounted(e.target.value)} /></Field>
        {counted !== '' && <p className={r2(counted - t.expected) ? 'os-warn' : 'os-green-t'}>{r2(counted - t.expected) === 0 ? 'Matches exactly.' : `Difference ${egp2(counted - t.expected)}`}</p>}
        <Field label="Note"><input className="os-input" value={note} onChange={e => setNote(e.target.value)} /></Field>
      </Modal>}
    </>
  );
}

/* ------------------------------------------------------------------ Quotes */
export function Quotes({ route, notify }) {
  const [list, reload] = useData('/admin/quotes');
  const [seller] = useData('/admin/till');
  const [tab, setTab] = useState('open');
  if (!list || !seller) return <div className="os-loading" />;
  const cur = list.find(q => q.id === route[0]), shown = list.filter(q => tab === 'all' || q.status === tab);
  const text = q => ['Rana Gaber', `عرض سعر رقم ${q.id}`, '', ...q.lines.map(l => `• ${l.name} × ${l.qty} = ${money(l.price * l.qty - l.discount)}`), q.discount ? `الخصم: ${money(q.discount)}` : '', `الإجمالي: ${money(q.total)} ج.م`, `ساري حتى ${q.validUntil}`].filter(Boolean).join('\n');
  return (
    <>
      <div className="os-head"><div><h1>Quotes</h1><p className="os-muted">Prices given to clients before they buy. Turn one into a sale with a tap.</p></div><a className="os-btn" href="#/os/pos"><Plus size={15} /> <span>New quote from the till</span></a></div>
      <div className="os-tabs">{[['open', 'Open'], ['converted', 'Sold'], ['cancelled', 'Cancelled'], ['all', 'All']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}<em>{k === 'all' ? list.length : list.filter(q => q.status === k).length}</em></button>)}</div>
      <section className="os-card os-flush"><table className="os-table"><thead><tr><th>Quote</th><th>Date</th><th>Client</th><th>Valid until</th><th>Status</th><th className="r">Total</th></tr></thead>
        <tbody>{shown.map(q => <tr key={q.id} className="click" onClick={() => { window.location.hash = `#/os/quotes/${q.id}`; }}><td><b>{q.id}</b></td><td>{dateTime(q.createdAt)}</td><td data-notr>{q.customer}<small>{q.phone}</small></td><td>{shortDate(q.validUntil)}</td><td><QBadge q={q} /></td><td className="r">{egp2(q.total)}</td></tr>)}</tbody></table>{!shown.length && <Empty>No quotes here.</Empty>}</section>
      {cur && <Drawer title={cur.id} sub={`${dateTime(cur.createdAt)} · ${cur.by}`} onClose={() => { window.location.hash = '#/os/quotes'; }} actions={<>
        {cur.status === 'open' && <a className="os-btn" href={`#/os/pos/quote/${cur.id}`}>Make it a sale</a>}
        <button className="os-btn os-btn-ghost" onClick={() => printNow(<QuoteDoc q={cur} />, 'A4')}><Printer size={15} /> <span>Print or PDF</span></button>
        <a className="os-btn os-btn-ghost" target="_blank" rel="noreferrer" href={waLink(cur.phone, text(cur))}><MessageCircle size={15} /> <span>WhatsApp</span></a>
        {cur.status === 'open' && <button className="os-btn os-btn-ghost danger" onClick={async () => { try { await api(`/admin/quotes/${cur.id}/cancel`, { method: 'POST' }); notify('Quote cancelled'); reload(); } catch (e) { notify(e.message, 'err'); } }}>Cancel quote</button>}</>}>
        <div className="os-row-between"><QBadge q={cur} />{cur.orderId && <a className="os-link" href={`#/os/orders/${cur.orderId}`}>{cur.orderId}</a>}</div>
        <div className="os-block">{cur.lines.map((l, i) => <div key={i} className="os-line"><div><b>{l.name}</b><small>{[l.color, l.size !== 'OS' ? l.size : ''].filter(Boolean).join(' · ')}</small></div><span>{`${l.qty} × ${egp2(l.price)}`}</span></div>)}
          <div className="os-totals">{cur.discount > 0 && <p><span>Discount</span><span>{egp2(cur.discount)}</span></p>}<p className="t"><span>Total</span><b>{egp2(cur.total)}</b></p></div></div>
        {cur.note && <p data-notr>{cur.note}</p>}
      </Drawer>}
    </>
  );
}
const QBadge = ({ q }) => <Badge tone={{ open: 'amber', converted: 'green', cancelled: 'grey' }[q.status]}>{{ open: 'Open', converted: 'Sold', cancelled: 'Cancelled' }[q.status]}</Badge>;

/* ------------------------------------------------------------------ Credit and installments */
export function Credit({ route, notify, user }) {
  const [d, reload] = useData('/admin/credit');
  const [till] = useData('/admin/till');
  const [q, setQ] = useState('');
  const [only, setOnly] = useState('owing');
  const [add, setAdd] = useState(null);
  if (!d || !till) return <div className="os-loading" />;
  const s = q.trim().toLowerCase(), owner = isOwner(user);
  const shown = d.clients.filter(c => (only === 'all' || (only === 'late' ? c.overdue > 0 : c.balance > 0)) && (!s || `${c.name} ${c.phone}`.toLowerCase().includes(s)));
  const cur = d.clients.find(c => c.id === route[0]);
  return (
    <>
      <div className="os-head"><div><h1>Credit and installments</h1><p className="os-muted">Who owes, what is late, and payments from clients. A payment settles the oldest sale first.</p></div><button className="os-btn" onClick={() => setAdd({ name: '', phone: '', area: '', level: 1, creditLimit: '' })}><Plus size={15} /> <span>Add client</span></button></div>
      <div className="os-stats"><Stat label="Clients owe us" value={egp2(d.total)} sub={`${d.clients.filter(c => c.balance > 0).length} clients`} /><Stat label="Late installments" value={egp2(d.overdue)} sub={`${d.clients.filter(c => c.overdue > 0).length} clients`} /></div>
      <div className="os-filters"><input className="os-input" placeholder="Search name or phone" value={q} onChange={e => setQ(e.target.value)} /><div className="os-seg">{[['owing', 'Owe us'], ['late', 'Late'], ['all', 'All']].map(([k, l]) => <button key={k} className={only === k ? 'on' : ''} onClick={() => setOnly(k)}>{l}</button>)}</div></div>
      <section className="os-card os-flush"><table className="os-table"><thead><tr><th>Client</th><th>Price list</th><th className="r">Limit</th><th className="r">Owes</th><th className="r">Late</th><th>Next installment</th></tr></thead>
        <tbody>{shown.map(c => <tr key={c.id} className="click" onClick={() => { window.location.hash = `#/os/credit/${c.id}`; }}><td data-notr><b>{c.name}</b><small>{c.phone}</small></td><td>{LEVELS[c.level]}</td><td className="r">{c.creditLimit ? egp2(c.creditLimit) : '—'}</td><td className="r">{egp2(c.balance)}</td><td className={`r ${c.overdue ? 'os-red-t' : ''}`}>{c.overdue ? egp2(c.overdue) : '—'}</td><td>{c.next ? shortDate(c.next) : '—'}</td></tr>)}</tbody></table>{!shown.length && <Empty>No clients here.</Empty>}</section>
      {cur && <CreditDrawer key={cur.id} c={cur} till={till} owner={owner} notify={notify} reload={reload} />}
      {add && <Modal title="Add client" onClose={() => setAdd(null)} actions={<button className="os-btn" onClick={async () => { try { const c = await api('/admin/credit/clients', { method: 'POST', body: add }); notify(`${c.name} added`); setAdd(null); setOnly('all'); reload(); } catch (e) { notify(e.message, 'err'); } }}>Add client</button>}>
        <div className="os-grid2"><Field label="Name"><input autoFocus className="os-input" value={add.name} onChange={e => setAdd({ ...add, name: e.target.value })} /></Field><Field label="Mobile"><input className="os-input" inputMode="tel" value={add.phone} onChange={e => setAdd({ ...add, phone: e.target.value })} /></Field><Field label="Area"><input className="os-input" value={add.area} onChange={e => setAdd({ ...add, area: e.target.value })} /></Field>
          {owner && <><Field label="Price list"><select className="os-input" value={add.level} onChange={e => setAdd({ ...add, level: +e.target.value })}>{Object.entries(LEVELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field><Field label="Credit limit" hint="Empty means no limit"><input className="os-input" type="number" min="0" value={add.creditLimit} onChange={e => setAdd({ ...add, creditLimit: e.target.value })} /></Field></>}</div>
      </Modal>}
    </>
  );
}

function CreditDrawer({ c, till, owner, notify, reload }) {
  const [p, setP] = useState({ amount: '', method: 'cash', account: '', payer: '', ref: '', note: '' });
  const [terms, setTerms] = useState({ level: c.level, creditLimit: c.creditLimit || '' });
  const [sp, setSp] = useState(c.specials || {});
  const [spq, setSpq] = useState('');
  const [prices] = useData(owner ? '/admin/prices' : null);
  const [busy, setBusy] = useState(false);
  const list = till.accounts.filter(a => a.method === p.method), acc = p.account || (list.length === 1 ? list[0].id : '');
  const pay = async () => { setBusy(true); try { const r = await api('/admin/credit/receipt', { method: 'POST', body: { ...p, account: acc, customerId: c.id } }); notify(`${r.id} · ${egp2(r.amount)}`); setP({ ...p, amount: '', payer: '', ref: '', note: '' }); reload(); printNow(<MoneyReceiptDoc r={r} />, '80mm 120mm'); } catch (e) { notify(e.message, 'err'); } setBusy(false); };
  const save = async () => { try { await api(`/admin/credit/clients/${c.id}`, { method: 'PATCH', body: { ...terms, specials: sp } }); notify('Saved'); reload(); } catch (e) { notify(e.message, 'err'); } };
  const remind = [`أهلًا ${c.name}،`, `معاك رانا جابر. الرصيد المتبقي عليك ${money(c.balance)} ج.م${c.overdue ? `، منهم ${money(c.overdue)} ج.م أقساط فات ميعادها` : ''}.`, 'لو حضرتك حوّلت بالفعل ابعتلنا صورة التحويل. شكرًا ليك.'].join('\n');
  const rows = prices?.rows || [], hits = spq.trim() ? rows.filter(r => `${r.name} ${r.nameAr} ${r.sku}`.toLowerCase().includes(spq.trim().toLowerCase()) && !(r.sku in sp)).slice(0, 5) : [];
  return (
    <Drawer title={c.name} sub={`${c.phone} · ${LEVELS[c.level]}`} onClose={() => { window.location.hash = '#/os/credit'; }} actions={<>{c.balance > 0 && <a className="os-btn os-btn-ghost" target="_blank" rel="noreferrer" href={waLink(c.phone, remind)}><MessageCircle size={15} /> <span>WhatsApp reminder</span></a>}{owner && <button className="os-btn" onClick={save}>Save terms</button>}</>}>
      <div className="os-stats os-stats-sm"><Stat label="Owes" value={egp2(c.balance)} /><Stat label="Late" value={egp2(c.overdue)} /><Stat label="Limit" value={c.creditLimit ? egp2(c.creditLimit) : '—'} /></div>
      <div className="os-block"><h4>Take a payment</h4>
        <Field label="Amount"><input className="os-input" type="number" min="0" step="any" inputMode="decimal" value={p.amount} onChange={e => setP({ ...p, amount: e.target.value })} placeholder={String(c.overdue || Math.max(0, c.balance))} /></Field>
        <div className="os-seg">{Object.entries(METHOD).map(([k, l]) => <button key={k} className={p.method === k ? 'on' : ''} onClick={() => setP({ ...p, method: k, account: '' })}>{l}</button>)}</div>
        <AccountPick method={p.method} accounts={till.accounts} value={acc} onChange={v => setP({ ...p, account: v })} />
        {p.method !== 'cash' && <div className="os-grid2"><Field label="Sent from (name or number)"><input className="os-input" value={p.payer} onChange={e => setP({ ...p, payer: e.target.value })} /></Field><Field label="Transaction number"><input className="os-input" value={p.ref} onChange={e => setP({ ...p, ref: e.target.value })} placeholder="Optional" /></Field></div>}
        <button className="os-btn" disabled={busy || !(Number(p.amount) > 0) || (p.method !== 'cash' && !acc)} onClick={pay}>Record payment</button>
      </div>
      <div className="os-block"><h4>Unpaid sales</h4>{c.orders.length ? c.orders.map(o => <div key={o.id} className="os-credo"><div className="os-row-between"><a className="os-link" href={`#/os/orders/${o.id}`}>{`${o.id} · ${shortDate(o.date)}`}</a><b>{egp2(o.remaining)}</b></div>{o.installments.map(i => <p key={i.n} className={i.late ? 'os-red-t' : i.remaining ? '' : 'os-green-t'}><span>{shortDate(i.due)}</span><span>{i.remaining ? egp2(i.remaining) : 'Paid'}</span></p>)}</div>) : <Empty>Nothing unpaid.</Empty>}</div>
      {owner && <div className="os-block"><h4>Terms</h4><div className="os-grid2"><Field label="Price list"><select className="os-input" value={terms.level} onChange={e => setTerms({ ...terms, level: +e.target.value })}>{Object.entries(LEVELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field><Field label="Credit limit" hint="Empty means no limit"><input className="os-input" type="number" min="0" value={terms.creditLimit} onChange={e => setTerms({ ...terms, creditLimit: e.target.value })} /></Field></div>
        <h4>Special prices</h4>
        {Object.entries(sp).map(([sku, v]) => <div key={sku} className="os-line"><div><b>{rows.find(r => r.sku === sku)?.name || sku}</b></div><input className="os-input os-input-sm" type="number" min="0" aria-label="Special price" value={v} onChange={e => setSp({ ...sp, [sku]: e.target.value })} /><button className="os-ibtn" aria-label="Remove" onClick={() => setSp(Object.fromEntries(Object.entries(sp).filter(([k]) => k !== sku)))}><Trash2 size={14} /></button></div>)}
        <input className="os-input" placeholder="Search an item to give a special price" value={spq} onChange={e => setSpq(e.target.value)} />
        {hits.map(r => <button key={r.sku} className="os-clientr" onClick={() => { setSp({ ...sp, [r.sku]: r.price }); setSpq(''); }}><b>{r.name}</b><small>{egp2(r.price)}</small></button>)}</div>}
    </Drawer>
  );
}

/* ------------------------------------------------------------------ Cash boxes */
export function Boxes({ notify, user }) {
  const [r, setR] = useState({ from: cairoDay(6), to: cairoDay() });
  const [d, reload] = useData(`/admin/boxes?from=${r.from}&to=${r.to}`);
  const [gl, setGl] = useState('');
  const [q, setQ] = useState('');
  const [more, setMore] = useState(60);
  const [edit, setEdit] = useState(null);
  const [mv, setMv] = useState(null);
  if (!d) return <div className="os-loading" />;
  const s = q.trim().toLowerCase(), name = c => d.boxes.find(b => b.gl === c)?.name || c;
  const shown = d.moves.filter(m => (gl ? m.gl === gl : m.gl !== '1101') && (!s || [m.payer, m.ref, m.client, m.doc].join(' ').toLowerCase().includes(s)));
  const move = async () => { try { await api('/admin/money/transfer', { method: 'POST', body: mv }); notify('Transfer recorded'); setMv(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  const saveAcc = async () => { try { await api('/admin/till', { method: 'PUT', body: { accounts: edit.accounts, maxDiscount: edit.maxDiscount } }); notify('Saved'); setEdit(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  const setA = (i, o) => setEdit({ ...edit, accounts: edit.accounts.map((a, j) => (j === i ? { ...a, ...o } : a)) });
  return (
    <>
      <div className="os-head"><div><h1>Cash boxes and transfers</h1><p className="os-muted">What is in the till, the safe, the bank and each InstaPay, wallet and card machine, and who sent each transfer.</p></div><div className="os-head-actions"><button className="os-btn os-btn-ghost" onClick={() => setMv({ from: '1101', to: '1120', amount: '', note: '' })}>Move money</button>{isOwner(user) && <button className="os-btn" onClick={() => setEdit({ accounts: d.accounts.filter(a => a.active !== false).map(a => ({ ...a })), maxDiscount: d.maxDiscount || '' })}>Receiving accounts</button>}</div></div>
      <div className="os-boxes">{d.boxes.map(b => <button key={b.gl} className={gl === b.gl ? 'on' : ''} onClick={() => { setGl(gl === b.gl ? '' : b.gl); setMore(60); }}><small>{b.name}</small>{b.number && <small data-notr dir="ltr">{b.number}</small>}<strong>{egp2(b.balance)}</strong></button>)}</div>
      <section className="os-card os-flush"><div className="os-card-head"><h2>{gl ? name(gl) : 'Transfers and card payments'}</h2></div>
        <div className="os-filters os-pad"><input className="os-input" type="date" aria-label="From" value={r.from} onChange={e => setR({ ...r, from: e.target.value })} /><input className="os-input" type="date" aria-label="To" value={r.to} onChange={e => setR({ ...r, to: e.target.value })} /><input className="os-input" placeholder="Sender, transaction number or client" value={q} onChange={e => setQ(e.target.value)} /></div>
        <table className="os-table"><thead><tr><th>Date</th><th>For</th><th>Account</th><th>Sent from</th><th>Transaction</th><th>Client</th><th>By</th><th className="r">Amount</th></tr></thead>
          <tbody>{shown.slice(0, more).map((m, i) => <tr key={`${m.doc}${i}`}><td>{dateTime(m.at)}</td><td><b>{m.doc}</b><small>{{ sale: 'Sale', receipt: 'Client payment', refund: 'Refund' }[m.kind]}</small></td><td>{name(m.gl)}</td><td data-notr>{m.payer || '—'}</td><td className="mono">{m.ref || '—'}</td><td data-notr>{m.client || '—'}</td><td data-notr>{m.by}</td><td className={`r ${m.amount < 0 ? 'os-red-t' : ''}`}>{egp2(m.amount)}</td></tr>)}</tbody>
          {shown.length > 0 && <tfoot><tr><td colSpan="7">{`${shown.length} movements`}</td><td className="r"><b>{egp2(shown.reduce((a, m) => a + m.amount, 0))}</b></td></tr></tfoot>}</table>
        {!shown.length && <Empty>Nothing in these days.</Empty>}{shown.length > more && <button className="os-btn os-btn-ghost" onClick={() => setMore(more + 100)}>Show more</button>}
      </section>
      {mv && <Modal title="Move money" onClose={() => setMv(null)} actions={<button className="os-btn" disabled={!(Number(mv.amount) > 0) || mv.from === mv.to} onClick={move}>Record</button>}><div className="os-grid2">{[['from', 'From'], ['to', 'To']].map(([k, l]) => <Field key={k} label={l}><select className="os-input" value={mv[k]} onChange={e => setMv({ ...mv, [k]: e.target.value })}>{d.boxes.map(b => <option key={b.gl} value={b.gl}>{b.name}</option>)}</select></Field>)}</div><Field label="Amount"><input className="os-input" type="number" min="0" step="any" value={mv.amount} onChange={e => setMv({ ...mv, amount: e.target.value })} /></Field><Field label="Note"><input className="os-input" value={mv.note} onChange={e => setMv({ ...mv, note: e.target.value })} /></Field></Modal>}
      {edit && <Modal title="Receiving accounts" onClose={() => setEdit(null)} actions={<button className="os-btn" onClick={saveAcc}>Save</button>}>
        <p className="os-muted">The cashier picks one of these for every card, InstaPay or wallet payment.</p>
        {edit.accounts.map((a, i) => <div key={a.id || i} className="os-accrow"><select className="os-input" aria-label="Kind" disabled={!!a.id} value={a.method} onChange={e => setA(i, { method: e.target.value })}><option value="instapay">InstaPay</option><option value="wallet">Wallet</option><option value="card">Card</option></select><input className="os-input" aria-label="Name" placeholder="Name shown to the cashier" value={a.name} onChange={e => setA(i, { name: e.target.value })} /><input className="os-input" dir="ltr" aria-label="Number" placeholder="Number or address" value={a.number} onChange={e => setA(i, { number: e.target.value })} /><button className="os-ibtn" aria-label="Remove" onClick={() => setEdit({ ...edit, accounts: edit.accounts.filter((_, j) => j !== i) })}><Trash2 size={14} /></button></div>)}
        <button className="os-link" onClick={() => setEdit({ ...edit, accounts: [...edit.accounts, { method: 'instapay', name: '', number: '' }] })}><Plus size={14} /> <span>Add account</span></button>
        <Field label="Most discount a cashier can give, %" hint="Empty means no limit"><input className="os-input" type="number" min="0" max="100" value={edit.maxDiscount} onChange={e => setEdit({ ...edit, maxDiscount: e.target.value })} /></Field>
      </Modal>}
    </>
  );
}

/* ------------------------------------------------------------------ Analytics */
export function Insights() {
  const [days, setDays] = useState(30);
  const [tab, setTab] = useState('advice');
  const [d] = useData(`/admin/insights?days=${days}`);
  if (!d) return <div className="os-loading" />;
  const growth = d.before ? Math.round((d.revenue / d.before - 1) * 100) : null;
  return (
    <>
      <div className="os-head"><div><h1>Analysis and advice</h1><p className="os-muted">What sells, what sits, who sells it, and what to do next.</p></div><div className="os-seg">{[7, 30, 90].map(n => <button key={n} className={days === n ? 'on' : ''} onClick={() => setDays(n)}>{`${n} days`}</button>)}</div></div>
      <div className="os-stats"><Stat label="Sales" value={egp2(d.revenue)} trend={growth} sub={`${d.orders} orders`} /><Stat label="Profit on items" value={egp2(d.profit)} sub="before expenses" /><Stat label="Discounts" value={egp2(d.discounts)} /><Stat label="Sold on account" value={egp2(d.credit)} /><Stat label="Quotes turned into sales" value={`${d.quotes.won} / ${d.quotes.made}`} /></div>
      <div className="os-tabs">{[['advice', 'Advice'], ['staff', 'Cashiers'], ['items', 'Best items'], ['order', 'Order now'], ['dead', 'Not selling'], ['below', 'Below cost'], ['times', 'Days and hours']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'advice' && <section className="os-card">{d.tips.length ? <ul className="os-tips">{d.tips.map((t, i) => <li key={i} className={t.tone}>{t.text}</li>)}</ul> : <Empty>Advice appears after a few days of sales.</Empty>}</section>}
      {tab === 'staff' && <T heads={['Cashier', 'Sales', 'Value', 'Discounts', 'On account', 'Shifts', 'Drawer differences']} rows={d.staff.map(s => [<b data-notr key="n">{s.name}</b>, s.orders, egp2(s.revenue), egp2(s.discounts), egp2(s.credit), s.shifts, <span key="d" className={s.diff < 0 ? 'os-red-t' : ''}>{egp2(s.diff)}</span>])} />}
      {tab === 'items' && <T heads={['Item', 'Class', 'Pieces', 'Sales', 'Profit']} rows={d.items.map(x => [<b key="n">{x.name}</b>, <Badge key="g" tone={{ A: 'green', B: 'amber', C: 'grey' }[x.grade]}>{x.grade}</Badge>, num(x.units), egp2(x.revenue), egp2(x.profit)])} />}
      {tab === 'order' && <T heads={['Item', 'Sold', 'In stock', 'Lasts', 'Order']} rows={d.shortage.map(x => [<b key="n">{x.name}</b>, num(x.sold), num(x.onHand), `${x.daysLeft} days`, <b key="o">{num(x.order)}</b>])} />}
      {tab === 'dead' && <T heads={['Item', 'In stock', 'Value at cost', 'Last sold']} rows={d.dead.map(x => [<b key="n">{x.name}</b>, num(x.units), egp2(x.value), x.last ? shortDate(x.last) : 'Never'])} />}
      {tab === 'below' && <T heads={['Item', 'Cost', 'Lowest price', 'After VAT']} rows={d.below.map(x => [<b key="n">{x.name}</b>, egp2(x.cost), egp2(x.price), <span key="v" className="os-red-t">{egp2(x.net)}</span>])} />}
      {tab === 'times' && <div className="os-cols os-cols-2"><section className="os-card"><h2>Days</h2><HBars rows={d.weekdays} value={x => x.value} label={x => x.day} format={egp2} /></section><section className="os-card"><h2>Hours</h2><HBars rows={d.hours.map((v, h) => ({ h, v })).filter(x => x.v)} value={x => x.v} label={x => `${x.h}:00`} format={egp2} /></section></div>}
    </>
  );
}
const T = ({ heads, rows }) => <section className="os-card os-flush"><table className="os-table"><thead><tr>{heads.map((h, i) => <th key={h} className={i ? 'r' : ''}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={j ? 'r' : ''}>{c}</td>)}</tr>)}</tbody></table>{!rows.length && <Empty>Nothing here.</Empty>}</section>;

/* ------------------------------------------------------------------ Prices */
const HEAD = { nameEn: ['الاسم بالإنجليزي', 'english name'], name: ['الاسم', 'اسم الصنف', 'الصنف', 'name'], barcode: ['الباركود', 'الكود', 'barcode'], category: ['القسم', 'category'], cost: ['التكلفة', 'سعر الشرا', 'cost'], price: ['قطاعي', 'سعر القطاعي', 'سعر البيع', 'retail', 'price'], wholesale: ['جملة', 'سعر الجملة', 'wholesale'], half: ['نص جملة', 'سعر نص الجملة', 'half wholesale'], studio: ['كمية المشغل', 'المشغل', 'الكمية', 'studio'], store: ['كمية المخزن', 'المخزن', 'materials store'] };
const COLS = [['price', 'Retail'], ['wholesale', 'Wholesale'], ['half', 'Half wholesale'], ['packSize', 'Pieces in a carton'], ['packPrice', 'Carton price'], ['maxDisc', 'Most discount %'], ['warranty', 'Warranty, months']];
export function Prices({ notify }) {
  const [d, reload] = useData('/admin/prices');
  const [ed, setEd] = useState({});
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [bulk, setBulk] = useState(null);
  const [imp, setImp] = useState(null);
  const shown = useMemo(() => (d?.rows || []).filter(r => r.status !== 'archived' && (cat === 'all' || r.category === cat) && (!q || `${r.name} ${r.nameAr} ${r.sku}`.toLowerCase().includes(q.toLowerCase()))), [d, q, cat]);
  if (!d) return <div className="os-loading" />;
  const n = Object.keys(ed).length, cname = id => d.categories.find(c => c.id === id)?.en || id;
  const save = async () => { try { const r = await api('/admin/prices', { method: 'PUT', body: { rows: Object.entries(ed).map(([sku, o]) => ({ sku, ...o })) } }); notify(`${r.updated} items updated`); setEd({}); reload(); } catch (e) { notify(e.message, 'err'); } };
  const X = () => import('xlsx');
  const sheet = async (rows, file) => { const x = await X(), ws = x.utils.aoa_to_sheet(rows); ws['!cols'] = rows[0].map((_, i) => ({ wch: i < 2 ? 30 : 14 })); const wb = x.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] }; x.utils.book_append_sheet(wb, ws, 'الأصناف'); x.writeFile(wb, file); };
  const heads = ['الاسم', 'الاسم بالإنجليزي', 'الباركود', 'القسم', 'التكلفة', 'قطاعي', 'جملة', 'نص جملة', 'كمية المشغل', 'كمية المخزن'];
  const template = () => sheet([heads, ['بوكيه توليب أبيض', 'White tulip bouquet', '', d.categories[0].ar, 0, 1200, 0, 0, '', '']], 'Rana Gaber items template.xlsx');
  const exportAll = () => sheet([heads.slice(0, 8), ...d.rows.map(r => [r.nameAr, r.name, '', d.categories.find(c => c.id === r.category)?.ar || r.category, r.cost, r.price, r.wholesale || '', r.half || ''])], 'Rana Gaber price list.xlsx');
  const read = async f => {
    if (!f) return;
    try {
      const x = await X(), wb = x.read(await f.arrayBuffer()), raw = x.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
      const head = (raw[0] || []).map(h => String(h).trim().toLowerCase()), at = Object.fromEntries(Object.entries(HEAD).map(([k, names]) => [k, head.findIndex(h => names.includes(h))]));
      if (at.name < 0 && at.barcode < 0) { notify('The first row must have the column names, as in the template.', 'err'); return; }
      const rows = raw.slice(1).map(r => Object.fromEntries(Object.entries(at).filter(([, i]) => i >= 0).map(([k, i]) => [k, typeof r[i] === 'string' ? r[i].trim() : k === 'barcode' ? String(r[i]) : r[i]])));
      const check = await api('/admin/prices/import', { method: 'POST', body: { rows, dryRun: true } }).catch(e => ({ error: e.message, problems: e.data?.problems || [] }));
      setImp({ rows, check, file: f.name });
    } catch { notify('This file could not be read. Save it as .xlsx and try again.', 'err'); }
  };
  return (
    <>
      <div className="os-head"><div><h1>Prices and Excel</h1><p className="os-muted">Retail, wholesale and carton prices in one table. Add or update many items from an Excel sheet.</p></div>
        <div className="os-head-actions"><button className="os-btn os-btn-ghost" onClick={() => setBulk({ category: 'all', field: 'wholesale', from: 'price', percent: -15, round: 5 })}>Change many prices</button><button className="os-btn os-btn-ghost" onClick={template}><Download size={15} /> <span>Excel template</span></button><button className="os-btn os-btn-ghost" onClick={exportAll}><Download size={15} /> <span>Export</span></button><label className="os-btn os-btn-ghost"><Upload size={15} /> <span>Import Excel</span><input type="file" hidden accept=".xlsx,.xls,.csv" onChange={e => { read(e.target.files[0]); e.target.value = ''; }} /></label>{n > 0 && <button className="os-btn" onClick={save}>{`Save ${n} items`}</button>}</div></div>
      <div className="os-filters"><input className="os-input" placeholder="Search items" value={q} onChange={e => setQ(e.target.value)} /><select className="os-input" aria-label="Category" value={cat} onChange={e => setCat(e.target.value)}><option value="all">All categories</option>{d.categories.map(c => <option key={c.id} value={c.id}>{c.en}</option>)}</select></div>
      <section className="os-card os-flush os-xscroll"><table className="os-table os-prices"><thead><tr><th>Item</th><th className="r">Cost</th>{COLS.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
        <tbody>{shown.slice(0, 200).map(r => <tr key={r.sku} className={ed[r.sku] ? 'on' : ''}><td><b>{r.name}</b><small>{`${r.sku} · ${cname(r.category)}`}</small></td><td className="r">{egp2(r.cost)}</td>{COLS.map(([k, l]) => { const v = ed[r.sku]?.[k] ?? (r[k] || ''); const low = ['price', 'wholesale', 'half'].includes(k) && Number(v) > 0 && Number(v) / (1 + d.rate / 100) < r.cost; return <td key={k}><input className={`os-input os-input-sm ${low ? 'os-low' : ''}`} title={low ? 'Below cost after VAT' : l} aria-label={l} type="number" min="0" step="any" value={v} onChange={e => setEd({ ...ed, [r.sku]: { ...ed[r.sku], [k]: e.target.value } })} /></td>; })}</tr>)}</tbody></table>{!shown.length && <Empty>No items here.</Empty>}{shown.length > 200 && <p className="os-muted os-pad">Showing the first 200. Search to narrow the list.</p>}</section>
      {bulk && <Modal title="Change many prices" onClose={() => setBulk(null)} actions={<button className="os-btn" onClick={async () => { try { const r = await api('/admin/prices/bulk', { method: 'POST', body: bulk }); notify(`${r.updated} items updated`); setBulk(null); reload(); } catch (e) { notify(e.message, 'err'); } }}>Change prices</button>}>
        <div className="os-grid2"><Field label="Category"><select className="os-input" value={bulk.category} onChange={e => setBulk({ ...bulk, category: e.target.value })}><option value="all">All categories</option>{d.categories.map(c => <option key={c.id} value={c.id}>{c.en}</option>)}</select></Field><Field label="Price to set"><select className="os-input" value={bulk.field} onChange={e => setBulk({ ...bulk, field: e.target.value })}>{COLS.slice(0, 3).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field><Field label="Starting from"><select className="os-input" value={bulk.from} onChange={e => setBulk({ ...bulk, from: e.target.value })}><option value="cost">Cost</option>{COLS.slice(0, 3).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field><Field label="Add or take off, %"><input className="os-input" type="number" value={bulk.percent} onChange={e => setBulk({ ...bulk, percent: e.target.value })} /></Field><Field label="Round to"><select className="os-input" value={bulk.round} onChange={e => setBulk({ ...bulk, round: +e.target.value })}>{[1, 5, 10, 50].map(x => <option key={x} value={x}>{x}</option>)}</select></Field></div>
      </Modal>}
      {imp && <Modal title={imp.file} onClose={() => setImp(null)} actions={!imp.check.error && <button className="os-btn" onClick={async () => { try { const r = await api('/admin/prices/import', { method: 'POST', body: { rows: imp.rows } }); notify(`${r.added} items added, ${r.updated} updated`); setImp(null); reload(); } catch (e) { notify(e.message, 'err'); } }}>Import</button>}>
        {imp.check.error ? <><p className="os-warn">{imp.check.error}</p>{imp.check.problems.map(p => <p key={p} className="os-small">{p}</p>)}</> : <><p>{`${imp.check.added} new items and ${imp.check.updated} to update.`}</p><p className="os-muted">New items start as drafts: sell them in the studio now, and add photos in Products before showing them on the website. For items already here only the prices change.</p></>}
      </Modal>}
    </>
  );
}
export { Search };
