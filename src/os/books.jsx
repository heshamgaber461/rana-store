import { useMemo, useState } from 'react';
import { Plus, Printer, Undo2, ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Receipt, Wallet, Lock, FileText, Search, MessageCircle } from 'lucide-react';
import { api, dateTime } from '../lib/api.js';
import { waLink, invoiceText } from './till.jsx';
import { useData, Badge, Stat, Drawer, Empty, Field, Modal } from './ui.jsx';
import { InvoiceDoc, ReceiptDoc, Preview, printNow, money, receiptPage } from './print.jsx';

const EGP = n => `EGP ${money(n)}`;
const day = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const iso10 = d => d.toISOString().slice(0, 10);
const monthStart = () => { const d = new Date(); return iso10(new Date(d.getFullYear(), d.getMonth(), 1)); };
const TYPE_LABEL = { invoice: 'Sale invoice', credit_note: 'Credit note', bill: 'Supplier bill', supplier_payment: 'Supplier payment', client_receipt: 'Money received', expense: 'Expense', transfer: 'Transfer', owner: 'Owner money', manual: 'Manual entry', opening: 'Opening balance', reversal: 'Reversal', stock: 'Stock difference', prepayment: 'Card prepayment', prepayment_refund: 'Card refund' };
const accName = (accounts, code) => { const a = accounts?.find(x => x.code === code); return a ? `${a.code} · ${a.name}` : code; };

function Period({ from, to, set, noFrom }) {
  const presets = [['This month', monthStart(), iso10(new Date())], ['Last month', iso10(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)), iso10(new Date(new Date().getFullYear(), new Date().getMonth(), 0))], ['This year', `${new Date().getFullYear()}-01-01`, iso10(new Date())], ['All time', '', '']];
  return (
    <div className="os-filters os-period">
      {!noFrom && <Field label="From"><input className="os-input" type="date" value={from} onChange={e => set({ from: e.target.value, to })} /></Field>}
      <Field label={noFrom ? 'As of' : 'To'}><input className="os-input" type="date" value={to} onChange={e => set({ from, to: e.target.value })} /></Field>
      <div className="os-seg">{presets.map(([l, f, t]) => <button key={l} className={from === (noFrom ? from : f) && to === t ? 'on' : ''} onClick={() => set({ from: noFrom ? '' : f, to: t })}>{l}</button>)}</div>
    </div>
  );
}

/* ================================================================== Accounts */
const ACC_TABS = [['overview', 'Overview'], ['journal', 'Journal'], ['accounts', 'Chart of accounts'], ['reports', 'Reports'], ['settings', 'Tax and closing']];

export function Accounting({ route, notify, user }) {
  const tab = ACC_TABS.some(([k]) => k === route[0]) ? route[0] : 'overview';
  return (
    <>
      <div className="os-head"><div><h1>Accounts</h1><p className="os-muted">Double-entry books kept automatically from every sale, return, purchase and payment.</p></div>
        <div className="os-head-actions"><a className="os-btn os-btn-ghost" href="#/os/money">Money in and out</a><a className="os-btn os-btn-ghost" href="#/os/invoices">Invoices</a></div></div>
      <div className="os-tabs">{ACC_TABS.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { window.location.hash = `#/os/accounting/${k}`; }}>{l}</button>)}</div>
      {tab === 'overview' && <Overview />}
      {tab === 'journal' && <Journal notify={notify} user={user} openId={route[1]} />}
      {tab === 'accounts' && <Chart notify={notify} openCode={route[1]} />}
      {tab === 'reports' && <Reports kind={route[1] || 'pnl'} />}
      {tab === 'settings' && <BooksSettings notify={notify} />}
    </>
  );
}

function Overview() {
  const [o] = useData('/admin/accounting/overview');
  if (!o) return <div className="os-loading" />;
  const cash = o.cash.reduce((a, c) => a + c.balance, 0);
  return (
    <>
      <div className="os-stats">
        <Stat label="Cash and bank" value={EGP(cash)} sub={`${o.cash.length} accounts`} />
        <Stat label="Profit this month" value={EGP(o.month.net)} sub={`sales ${EGP(o.month.revenue)}`} />
        <Stat label="Clients owe us" value={EGP(o.receivable + o.courier)} sub={`courier ${EGP(o.courier)}`} />
        <Stat label="We owe suppliers" value={EGP(o.payable)} />
        <Stat label="VAT to pay" value={EGP(o.vatDue)} sub="sales VAT less purchase VAT" />
      </div>
      <div className="os-cols">
        <section className="os-card">
          <div className="os-card-head"><h2>Cash and bank</h2><a className="os-link" href="#/os/money">Record money</a></div>
          <ul className="os-list">{o.cash.map(c => <li key={c.code}><Wallet size={18} strokeWidth={1.5} /><div><b>{c.name}</b><small className="mono">{c.code}</small></div><a className={`os-link ${c.balance < 0 ? 'os-red-t' : ''}`} href={`#/os/accounting/accounts/${c.code}`}>{EGP(c.balance)}</a></li>)}</ul>
        </section>
        <section className="os-card">
          <div className="os-card-head"><h2>This month</h2><a className="os-link" href="#/os/accounting/reports/pnl">Profit and loss</a></div>
          <div className="os-mini">
            <p><span>Sales after returns and discounts</span><b>{EGP(o.month.revenue)}</b></p>
            <p><span>Gross profit</span><b>{EGP(o.month.gross)}</b></p>
            <p><span>Expenses</span><b>{EGP(o.month.opex)}</b></p>
            <p><span>Net profit</span><b className={o.month.net < 0 ? 'os-red-t' : ''}>{EGP(o.month.net)}</b></p>
          </div>
        </section>
        <section className="os-card">
          <div className="os-card-head"><h2>Balances</h2></div>
          <div className="os-mini">
            <p><span>Stock at cost</span><b>{EGP(o.stock)}</b></p>
            <p><span>Card prepayments held</span><b>{EGP(o.prepayments)}</b></p>
            <p><span>Journal entries</span><b>{o.entries}</b></p>
            <p><span>Books closed up to</span><b>{o.lockDate || 'Open'}</b></p>
          </div>
        </section>
      </div>
    </>
  );
}

function Lines({ je, accounts }) {
  return (
    <table className="os-table os-je">
      <thead><tr><th>Account</th><th>Party</th><th className="r">Debit</th><th className="r">Credit</th></tr></thead>
      <tbody>{je.lines.map((l, i) => <tr key={i}><td>{accName(accounts, l.a)}{l.n && <small>{l.n}</small>}</td><td>{l.p || ''}</td><td className="r">{l.d ? money(l.d) : ''}</td><td className="r">{l.c ? money(l.c) : ''}</td></tr>)}</tbody>
      <tfoot><tr><td colSpan="2"><b>Total</b></td><td className="r"><b>{money(je.total)}</b></td><td className="r"><b>{money(je.total)}</b></td></tr></tfoot>
    </table>
  );
}

function Journal({ notify, openId }) {
  const [f, setF] = useState({ from: '', to: '', q: '', type: '' });
  const [data, reload] = useData(`/admin/accounting/journal?from=${f.from}&to=${f.to}&type=${f.type}&q=${encodeURIComponent(f.q)}`, [f.from, f.to, f.type, f.q]);
  const [acc] = useData('/admin/accounting/accounts');
  const [entry, setEntry] = useState(null);
  if (!data || !acc) return <div className="os-loading" />;
  const open = data.entries.find(e => e.id === openId);
  const undo = async je => {
    const reason = window.prompt('Why is this entry being reversed?') ?? null;
    if (reason === null) return;
    try { const r = await api(`/admin/accounting/journal/${je.id}/reverse`, { method: 'POST', body: { reason } }); notify(`${je.id} reversed by ${r.id}`); reload(); window.location.hash = '#/os/accounting/journal'; } catch (e) { notify(e.message, 'err'); }
  };
  return (
    <>
      <div className="os-filters">
        <input className="os-input" placeholder="Search entry, document or description" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} />
        <select className="os-input" value={f.type} onChange={e => setF({ ...f, type: e.target.value })}><option value="">All kinds</option>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input className="os-input" type="date" value={f.from} onChange={e => setF({ ...f, from: e.target.value })} title="From" />
        <input className="os-input" type="date" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} title="To" />
        <button className="os-btn" onClick={() => setEntry({ date: iso10(new Date()), memo: '', reference: '', lines: [{ a: '', d: '', c: '' }, { a: '', d: '', c: '' }] })}><Plus size={15} /> Manual entry</button>
      </div>
      <section className="os-card os-flush">
        <table className="os-table">
          <thead><tr><th>Entry</th><th>Date</th><th>Kind</th><th>Document</th><th>Description</th><th className="r">Amount</th></tr></thead>
          <tbody>{data.entries.map(e => (
            <tr key={e.id} className="click" onClick={() => { window.location.hash = `#/os/accounting/journal/${e.id}`; }}>
              <td><b className="mono">{e.id}</b>{e.reversedBy && <small>reversed</small>}</td><td>{day(e.date)}</td><td>{TYPE_LABEL[e.type] || e.type}</td><td className="mono">{e.ref}</td><td>{e.memo}</td><td className="r">{money(e.total)}</td>
            </tr>
          ))}</tbody>
        </table>
        {!data.entries.length && <Empty>No entries for this filter.</Empty>}
        {data.total > data.entries.length && <p className="os-muted os-small os-pad">Showing the latest {data.entries.length} of {data.total}. Narrow the dates to see more.</p>}
      </section>
      {open && (
        <Drawer wide title={open.id} sub={`${day(open.date)} · ${TYPE_LABEL[open.type] || open.type} · ${open.by}`} onClose={() => { window.location.hash = '#/os/accounting/journal'; }}
          actions={!open.reversedBy && !['invoice', 'credit_note', 'reversal'].includes(open.type) ? <button className="os-btn os-btn-ghost danger" onClick={() => undo(open)}><Undo2 size={15} /> Reverse this entry</button> : null}>
          <p><b>{open.memo}</b><br /><span className="os-muted">Document {open.ref}{open.reversedBy ? ` · reversed by ${open.reversedBy}` : ''}</span></p>
          <Lines je={open} accounts={acc.accounts} />
        </Drawer>
      )}
      {entry && <ManualEntry entry={entry} setEntry={setEntry} accounts={acc.accounts} notify={notify} done={() => { setEntry(null); reload(); }} />}
    </>
  );
}

function ManualEntry({ entry, setEntry, accounts, notify, done }) {
  const d = entry.lines.reduce((a, l) => a + (Number(l.d) || 0), 0), c = entry.lines.reduce((a, l) => a + (Number(l.c) || 0), 0);
  const ok = d > 0 && Math.abs(d - c) < 0.01 && entry.lines.filter(l => l.a && (Number(l.d) || Number(l.c))).length >= 2;
  const set = (i, k, v) => setEntry({ ...entry, lines: entry.lines.map((l, j) => j === i ? { ...l, [k]: v, ...(k === 'd' && v ? { c: '' } : {}), ...(k === 'c' && v ? { d: '' } : {}) } : l) });
  const save = async () => { try { const je = await api('/admin/accounting/journal', { method: 'POST', body: { ...entry, lines: entry.lines.filter(l => l.a).map(l => ({ a: l.a, d: Number(l.d) || 0, c: Number(l.c) || 0, n: l.n })) } }); notify(`${je.id} posted`); done(); } catch (e) { notify(e.message, 'err'); } };
  return (
    <Modal title="Manual journal entry" onClose={() => setEntry(null)} actions={<button className="os-btn" disabled={!ok} onClick={save}>Post entry</button>}>
      <div className="os-grid2">
        <Field label="Date"><input className="os-input" type="date" value={entry.date} onChange={e => setEntry({ ...entry, date: e.target.value })} /></Field>
        <Field label="Reference"><input className="os-input" value={entry.reference} onChange={e => setEntry({ ...entry, reference: e.target.value })} placeholder="e.g. December depreciation" /></Field>
      </div>
      <Field label="Description"><input className="os-input" value={entry.memo} onChange={e => setEntry({ ...entry, memo: e.target.value })} /></Field>
      <label className="os-check"><input type="checkbox" checked={!!entry.opening} onChange={e => setEntry({ ...entry, opening: e.target.checked })} /> This is an opening balance</label>
      <div className="os-je-edit">
        {entry.lines.map((l, i) => (
          <div key={i} className="os-je-row">
            <select className="os-input" value={l.a} onChange={e => set(i, 'a', e.target.value)}><option value="">Account…</option>{accounts.filter(a => a.active !== false).map(a => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</select>
            <input className="os-input" type="number" min="0" step="0.01" placeholder="Debit" value={l.d} onChange={e => set(i, 'd', e.target.value)} />
            <input className="os-input" type="number" min="0" step="0.01" placeholder="Credit" value={l.c} onChange={e => set(i, 'c', e.target.value)} />
          </div>
        ))}
        <button className="os-link" onClick={() => setEntry({ ...entry, lines: [...entry.lines, { a: '', d: '', c: '' }] })}><Plus size={13} /> Add a line</button>
      </div>
      <p className={`os-small ${ok ? 'os-muted' : 'os-red-t'}`}>Debit {money(d)} · Credit {money(c)}{Math.abs(d - c) >= 0.01 ? ` · difference ${money(Math.abs(d - c))}` : ' · balanced'}</p>
    </Modal>
  );
}

function Chart({ notify, openCode }) {
  const [data, reload] = useData('/admin/accounting/accounts');
  const [add, setAdd] = useState(null);
  const [per, setPer] = useState({ from: '', to: '' });
  const [led] = useData(openCode ? `/admin/accounting/ledger/${openCode}?from=${per.from}&to=${per.to}` : null, [openCode, per.from, per.to]);
  if (!data) return <div className="os-loading" />;
  const groups = Object.entries(data.types);
  return (
    <>
      <div className="os-row-between os-mb"><p className="os-muted os-small">Tap an account to see every movement in it.</p><button className="os-btn" onClick={() => setAdd({ code: '', name: '', nameAr: '', type: 'expense', cash: false })}><Plus size={15} /> New account</button></div>
      <div className="os-cols">
        {groups.map(([t, label]) => (
          <section key={t} className="os-card os-flush">
            <div className="os-card-head os-pad"><h2>{label}</h2></div>
            <table className="os-table"><tbody>{data.accounts.filter(a => a.type === t).map(a => (
              <tr key={a.code} className={`click ${a.active === false ? 'os-dim' : ''}`} onClick={() => { window.location.hash = `#/os/accounting/accounts/${a.code}`; }}><td className="mono">{a.code}</td><td>{a.name}<small dir="rtl">{a.nameAr}</small></td><td className="r">{money(a.balance)}</td></tr>
            ))}</tbody></table>
          </section>
        ))}
      </div>
      {openCode && (
        <Drawer wide title={accName(data.accounts, openCode)} sub="Account statement" onClose={() => { window.location.hash = '#/os/accounting/accounts'; }}
          actions={led && <button className="os-btn os-btn-ghost" onClick={() => printNow(<Statement title={accName(data.accounts, openCode)} st={led} per={per} />)}><Printer size={15} /> Print</button>}>
          <Period from={per.from} to={per.to} set={setPer} />
          {!led ? <div className="os-loading" /> : <StatementTable st={led} />}
        </Drawer>
      )}
      {add && (
        <Modal title="New account" onClose={() => setAdd(null)} actions={<button className="os-btn" disabled={!add.code || !add.name} onClick={async () => { try { await api('/admin/accounting/accounts', { method: 'POST', body: add }); notify(`Account ${add.code} added`); setAdd(null); reload(); } catch (e) { notify(e.message, 'err'); } }}>Add account</button>}>
          <div className="os-grid2">
            <Field label="Number" hint="3 to 6 digits, in the range of its type (6xxx for expenses)"><input className="os-input" value={add.code} onChange={e => setAdd({ ...add, code: e.target.value.replace(/\D/g, '') })} /></Field>
            <Field label="Type"><select className="os-input" value={add.type} onChange={e => setAdd({ ...add, type: e.target.value })}>{groups.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Name"><input className="os-input" value={add.name} onChange={e => setAdd({ ...add, name: e.target.value })} /></Field>
            <Field label="Name in Arabic"><input className="os-input" dir="rtl" value={add.nameAr} onChange={e => setAdd({ ...add, nameAr: e.target.value })} /></Field>
          </div>
          {add.type === 'asset' && <label className="os-check"><input type="checkbox" checked={add.cash} onChange={e => setAdd({ ...add, cash: e.target.checked })} /> This is a cash box or bank account (money can be paid from it)</label>}
        </Modal>
      )}
    </>
  );
}

function StatementTable({ st }) {
  return (
    <table className="os-table">
      <thead><tr><th>Date</th><th>Entry</th><th>Description</th><th className="r">Debit</th><th className="r">Credit</th><th className="r">Balance</th></tr></thead>
      <tbody>
        <tr><td colSpan="5"><b>Opening balance</b></td><td className="r"><b>{money(st.opening)}</b></td></tr>
        {st.rows.map((r, i) => <tr key={i}><td>{day(r.date)}</td><td className="mono"><a className="os-link" href={`#/os/accounting/journal/${r.entry}`}>{r.ref}</a></td><td>{r.memo}</td><td className="r">{r.debit ? money(r.debit) : ''}</td><td className="r">{r.credit ? money(r.credit) : ''}</td><td className="r">{money(r.balance)}</td></tr>)}
        <tr><td colSpan="5"><b>Closing balance</b></td><td className="r"><b>{money(st.closing)}</b></td></tr>
      </tbody>
    </table>
  );
}
function Statement({ title, st, per, party }) {
  return (
    <article className="inv"><header className="inv-head"><div><b className="inv-brand">Rana Gaber</b><p>{party || ''}</p></div><div className="inv-title"><h1>Statement<span dir="rtl">كشف حساب</span></h1><p>{title}<br />{per.from || 'Start'} → {per.to || day(new Date().toISOString())}</p></div></header>
      <StatementTable st={st} /></article>
  );
}

/* ---------------------------------------------------------------- reports */
const REPORTS = [['pnl', 'Profit and loss'], ['balance', 'Balance sheet'], ['trial', 'Trial balance'], ['vat', 'VAT'], ['receivables', 'Who owes us'], ['payables', 'Who we owe']];
function Reports({ kind }) {
  const [per, setPer] = useState({ from: kind === 'balance' ? '' : monthStart(), to: iso10(new Date()) });
  const [r] = useData(`/admin/accounting/reports/${kind}?from=${per.from}&to=${per.to}`, [kind, per.from, per.to]);
  const body = !r ? null : kind === 'pnl' ? <PnL r={r} /> : kind === 'balance' ? <BalanceSheet r={r} /> : kind === 'trial' ? <Trial r={r} /> : kind === 'vat' ? <Vat r={r} /> : <Aging rows={r} kind={kind} />;
  return (
    <>
      <div className="os-seg os-mb">{REPORTS.map(([k, l]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => { window.location.hash = `#/os/accounting/reports/${k}`; }}>{l}</button>)}</div>
      {!['receivables', 'payables'].includes(kind) && <Period from={per.from} to={per.to} set={setPer} noFrom={kind === 'balance'} />}
      <section className="os-card">
        <div className="os-card-head"><h2>{REPORTS.find(x => x[0] === kind)?.[1]}</h2>{r && <button className="os-btn os-btn-ghost os-btn-sm" onClick={() => printNow(<article className="inv"><header className="inv-head"><div><b className="inv-brand">Rana Gaber</b></div><div className="inv-title"><h1>{REPORTS.find(x => x[0] === kind)?.[1]}</h1><p>{per.from || 'Start'} → {per.to}</p></div></header>{body}</article>)}><Printer size={14} /> Print</button>}</div>
        {!r ? <div className="os-loading" /> : body}
      </section>
    </>
  );
}
const Sec = ({ title, rows, total, neg }) => (
  <>
    <tr className="os-sec"><td colSpan="2"><b>{title}</b></td></tr>
    {rows.map(l => <tr key={l.code}><td><span className="mono">{l.code}</span> {l.name}</td><td className="r">{money(neg ? -l.amount : l.amount)}</td></tr>)}
    <tr className="os-subt"><td>Total {title.toLowerCase()}</td><td className="r">{money(neg ? -total : total)}</td></tr>
  </>
);
function PnL({ r }) {
  return (
    <table className="os-table os-fin"><tbody>
      <Sec title="Income" rows={r.income} total={r.revenue} />
      <Sec title="Cost of sales" rows={r.cogs} total={r.cost} />
      <tr className="os-big"><td>Gross profit <small>{r.grossMargin}% margin</small></td><td className="r">{money(r.gross)}</td></tr>
      <Sec title="Expenses" rows={r.expenses} total={r.opex} />
      <tr className="os-big"><td>Net profit</td><td className={`r ${r.net < 0 ? 'os-red-t' : ''}`}>{money(r.net)}</td></tr>
    </tbody></table>
  );
}
function BalanceSheet({ r }) {
  return (
    <>
      <table className="os-table os-fin"><tbody>
        <Sec title="Assets" rows={r.assets} total={r.totalAssets} />
        <Sec title="Liabilities" rows={r.liabilities} total={r.totalLiabilities} />
        <Sec title="Equity" rows={r.equity} total={r.totalEquity} />
        <tr className="os-big"><td>Liabilities and equity</td><td className="r">{money(r.totalLiabilities + r.totalEquity)}</td></tr>
      </tbody></table>
      <p className={`os-small ${r.balanced ? 'os-muted' : 'os-red-t'}`}>{r.balanced ? 'Assets equal liabilities plus equity.' : 'The sheet does not balance. Check manual entries.'}</p>
    </>
  );
}
function Trial({ r }) {
  return (
    <table className="os-table">
      <thead><tr><th>Account</th><th className="r">Debits</th><th className="r">Credits</th><th className="r">Debit balance</th><th className="r">Credit balance</th></tr></thead>
      <tbody>{r.rows.map(x => <tr key={x.code}><td><span className="mono">{x.code}</span> {x.name}</td><td className="r">{money(x.debit)}</td><td className="r">{money(x.credit)}</td><td className="r">{x.balanceDebit ? money(x.balanceDebit) : ''}</td><td className="r">{x.balanceCredit ? money(x.balanceCredit) : ''}</td></tr>)}</tbody>
      <tfoot><tr><td><b>Totals</b></td><td className="r"><b>{money(r.totals.debit)}</b></td><td className="r"><b>{money(r.totals.credit)}</b></td><td className="r"><b>{money(r.totals.balanceDebit)}</b></td><td className="r"><b>{money(r.totals.balanceCredit)}</b></td></tr></tfoot>
    </table>
  );
}
function Vat({ r }) {
  return (
    <>
      <div className="os-stats"><Stat label="VAT on sales" value={EGP(r.output)} /><Stat label="VAT on purchases" value={EGP(r.input)} /><Stat label={r.due >= 0 ? 'VAT to pay' : 'VAT to reclaim'} value={EGP(Math.abs(r.due))} /></div>
      <table className="os-table"><thead><tr><th>Documents</th><th className="r">Count</th><th className="r">Before VAT</th><th className="r">VAT</th></tr></thead><tbody>
        <tr><td>Sales invoices</td><td className="r">{r.sales.count}</td><td className="r">{money(r.sales.net)}</td><td className="r">{money(r.sales.vat)}</td></tr>
        <tr><td>Credit notes (returns)</td><td className="r">{r.returns.count}</td><td className="r">−{money(r.returns.net)}</td><td className="r">−{money(r.returns.vat)}</td></tr>
        <tr><td>Purchases and expenses with VAT</td><td className="r">{r.purchases.count}</td><td className="r">{money(r.purchases.net)}</td><td className="r">{money(r.purchases.vat)}</td></tr>
      </tbody></table>
      <p className="os-muted os-small">Pay the VAT due, then record it in Money in and out as an expense against account 2210, or post a manual entry from 2200/1400 to the bank.</p>
    </>
  );
}
function Aging({ rows, kind }) {
  const sup = kind === 'payables';
  return (
    <>
      <table className="os-table">
        <thead><tr><th>{sup ? 'Supplier' : 'Client'}</th><th className="r">Under 30 days</th><th className="r">31–60</th><th className="r">61–90</th><th className="r">Over 90</th><th className="r">Total</th></tr></thead>
        <tbody>{rows.map(x => <tr key={x.party} className="click" onClick={() => { window.location.hash = sup ? `#/os/purchasing/supplier/${x.party}` : `#/os/money/statement/${x.party}`; }}><td><b>{x.name}</b><small className="mono">{x.party}</small></td><td className="r">{money(x.current)}</td><td className="r">{money(x.d30)}</td><td className="r">{money(x.d60)}</td><td className={`r ${x.d90 ? 'os-red-t' : ''}`}>{money(x.d90)}</td><td className="r"><b>{money(x.total)}</b></td></tr>)}</tbody>
      </table>
      {!rows.length && <Empty>{sup ? 'Nothing owed to suppliers.' : 'No client owes anything.'}</Empty>}
    </>
  );
}

function BooksSettings({ notify }) {
  const [s, reload] = useData('/admin/accounting/settings');
  const [f, setF] = useState(null);
  if (!s) return <div className="os-loading" />;
  const v = f || { tax: s.tax, accounting: s.accounting };
  const t = v.tax;
  const set = (k, val) => setF({ ...v, tax: { ...t, [k]: val } });
  const save = async () => { try { await api('/admin/accounting/settings', { method: 'PUT', body: v }); notify('Saved'); setF(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  return (
    <div className="os-cols">
      <section className="os-card os-span2">
        <div className="os-card-head"><h2>On every invoice</h2></div>
        <div className="os-grid2">
          <Field label="Legal name"><input className="os-input" value={t.legalName || ''} onChange={e => set('legalName', e.target.value)} /></Field>
          <Field label="Legal name in Arabic"><input className="os-input" dir="rtl" value={t.legalNameAr || ''} onChange={e => set('legalNameAr', e.target.value)} /></Field>
          <Field label="Tax registration number"><input className="os-input" value={t.registrationNo || ''} onChange={e => set('registrationNo', e.target.value)} placeholder="000-000-000" /></Field>
          <Field label="Commercial register"><input className="os-input" value={t.commercialRegister || ''} onChange={e => set('commercialRegister', e.target.value)} /></Field>
          <Field label="Address"><input className="os-input" value={t.address || ''} onChange={e => set('address', e.target.value)} /></Field>
          <Field label="Address in Arabic"><input className="os-input" dir="rtl" value={t.addressAr || ''} onChange={e => set('addressAr', e.target.value)} /></Field>
          <Field label="Phone"><input className="os-input" value={t.phone || ''} onChange={e => set('phone', e.target.value)} /></Field>
          <Field label="VAT rate %"><input className="os-input" type="number" min="0" max="30" value={t.rate} onChange={e => set('rate', e.target.value)} /></Field>
          <Field label="Note at the bottom"><input className="os-input" value={t.invoiceNote || ''} onChange={e => set('invoiceNote', e.target.value)} /></Field>
          <Field label="Note in Arabic"><input className="os-input" dir="rtl" value={t.invoiceNoteAr || ''} onChange={e => set('invoiceNoteAr', e.target.value)} /></Field>
        </div>
        <label className="os-check"><input type="checkbox" checked={t.inclusive !== false} onChange={e => set('inclusive', e.target.checked)} /> Shop prices already include VAT</label>
      </section>
      <section className="os-card">
        <div className="os-card-head"><h2><Lock size={16} /> Close the books</h2></div>
        <p className="os-muted os-small">Once a month is checked and VAT is filed, close it: nobody can post an entry dated on or before this day.</p>
        <Field label="Closed up to and including"><input className="os-input" type="date" value={v.accounting.lockDate || ''} onChange={e => setF({ ...v, accounting: { ...v.accounting, lockDate: e.target.value } })} /></Field>
        <p className="os-muted os-small">Books started {day(s.accounting.startDate)}.</p>
      </section>
      <div className="os-span3"><button className="os-btn" disabled={!f} onClick={save}>Save</button></div>
    </div>
  );
}

/* ================================================================== Money in and out */
const MONEY_KIND = { expense: ['Expense', ArrowUpRight], supplier_payment: ['Pay a supplier', ArrowUpRight], client_receipt: ['Money received', ArrowDownLeft], transfer: ['Move money', ArrowLeftRight], owner: ['Owner money', Wallet] };

export function Money({ route, notify }) {
  const [kind, setKind] = useState('');
  const [data, reload] = useData(`/admin/money?kind=${kind}`, [kind]);
  const [purch] = useData('/admin/purchasing');
  const [clients] = useData('/admin/customers');
  const [form, setForm] = useState(null);
  const [st] = useData(route[0] === 'statement' && route[1] ? `/admin/clients/${route[1]}/statement` : null, [route[1]]);
  if (!data) return <div className="os-loading" />;
  const start = k => setForm({ kind: k, date: iso10(new Date()), amount: '', account: data.cash[0]?.code || '', expenseAccount: data.expenseAccounts[0]?.code || '', from: k === 'transfer' ? '1101' : '', to: k === 'transfer' ? '1120' : '', supplierId: '', customerId: '', fee: '', vat: '', payee: '', note: '', reference: '', direction: 'in', onCredit: false });
  const save = async () => {
    const b = { ...form, amount: Number(form.amount), vat: Number(form.vat) || 0, fee: Number(form.fee) || 0 };
    if (form.kind === 'client_receipt' && form.from !== 'courier') b.from = '';
    if (form.kind === 'expense' && !form.onCredit) b.supplierId = '';
    try { const d = await api(`/admin/money/${form.kind}`, { method: 'POST', body: b }); notify(`${d.id} recorded`); setForm(null); reload(); } catch (e) { notify(e.message, 'err'); }
  };
  const accLabel = code => data.cash.find(a => a.code === code)?.name || code;
  return (
    <>
      <div className="os-head"><div><h1>Money in and out</h1><p className="os-muted">Expenses, supplier payments, money from clients and the courier, and moves between the till, the safe and the bank.</p></div></div>
      <div className="os-actions-grid">{Object.entries(MONEY_KIND).map(([k, [l, I]]) => <button key={k} className="os-action" onClick={() => start(k)}><I size={20} strokeWidth={1.5} /><b>{l}</b></button>)}</div>
      <div className="os-tabs">{[['', 'All'], ...Object.entries(MONEY_KIND).map(([k, [l]]) => [k, l])].map(([k, l]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}</div>
      <section className="os-card os-flush">
        <table className="os-table">
          <thead><tr><th>Number</th><th>Date</th><th>Kind</th><th>Details</th><th>Account</th><th className="r">Amount</th></tr></thead>
          <tbody>{data.docs.map(d => (
            <tr key={d.id} className="click" onClick={() => { window.location.hash = `#/os/accounting/journal/${d.journalId}`; }}>
              <td><b className="mono">{d.id}</b>{d.status === 'void' && <small className="os-red-t">reversed</small>}</td><td>{day(d.date)}</td><td>{MONEY_KIND[d.kind]?.[0]}</td>
              <td>{d.kind === 'expense' ? `${d.payee || ''}${d.note ? ` · ${d.note}` : ''}` : d.kind === 'transfer' ? `${accLabel(d.account)} → ${accLabel(d.to)}` : d.party === 'courier' ? 'Courier' : (purch?.suppliers.find(s => s.id === d.party)?.name || clients?.find(c => c.id === d.party)?.name || d.party)}{d.reference && <small>{d.reference}</small>}</td>
              <td>{accLabel(d.account)}</td><td className="r">{money(d.amount)}</td>
            </tr>
          ))}</tbody>
        </table>
        {!data.docs.length && <Empty>Nothing recorded yet.</Empty>}
      </section>
      {form && (
        <Modal title={MONEY_KIND[form.kind][0]} onClose={() => setForm(null)} actions={<button className="os-btn" disabled={!(Number(form.amount) > 0)} onClick={save}>Record</button>}>
          <div className="os-grid2">
            <Field label="Date"><input className="os-input" type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Amount (EGP)"><input className="os-input" type="number" min="0" step="0.01" autoFocus value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} /></Field>
          </div>
          {form.kind === 'expense' && <>
            <div className="os-grid2">
              <Field label="What for"><select className="os-input" value={form.expenseAccount} onChange={e => setForm({ ...form, expenseAccount: e.target.value })}>{data.expenseAccounts.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}</select></Field>
              <Field label="VAT included (EGP)" hint="Only if the receipt is a tax invoice"><input className="os-input" type="number" min="0" step="0.01" value={form.vat} onChange={e => setForm({ ...form, vat: e.target.value })} /></Field>
              <Field label="Paid to"><input className="os-input" value={form.payee} onChange={e => setForm({ ...form, payee: e.target.value })} placeholder="e.g. Landlord, Meta, electrician" /></Field>
              <Field label="Their receipt number"><input className="os-input" value={form.reference} onChange={e => setForm({ ...form, reference: e.target.value })} /></Field>
            </div>
            <label className="os-check"><input type="checkbox" checked={form.onCredit} onChange={e => setForm({ ...form, onCredit: e.target.checked })} /> Not paid yet: we owe a supplier</label>
            {form.onCredit ? <Field label="Supplier"><select className="os-input" value={form.supplierId} onChange={e => setForm({ ...form, supplierId: e.target.value })}><option value="">Choose…</option>{purch?.suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
              : <Field label="Paid from"><select className="os-input" value={form.account} onChange={e => setForm({ ...form, account: e.target.value })}>{data.cash.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}</select></Field>}
          </>}
          {form.kind === 'supplier_payment' && <div className="os-grid2">
            <Field label="Supplier"><select className="os-input" value={form.supplierId} onChange={e => setForm({ ...form, supplierId: e.target.value })}><option value="">Choose…</option>{purch?.suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <Field label="Paid from"><select className="os-input" value={form.account} onChange={e => setForm({ ...form, account: e.target.value })}>{data.cash.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}</select></Field>
            <Field label="Transfer or cheque number"><input className="os-input" value={form.reference} onChange={e => setForm({ ...form, reference: e.target.value })} /></Field>
          </div>}
          {form.kind === 'client_receipt' && <div className="os-grid2">
            <Field label="From"><select className="os-input" value={form.from === 'courier' ? 'courier' : form.customerId} onChange={e => setForm({ ...form, from: e.target.value === 'courier' ? 'courier' : '', customerId: e.target.value === 'courier' ? '' : e.target.value })}><option value="">Choose…</option><option value="courier">Courier (cash collected on delivery)</option>{clients?.map(c => <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>)}</select></Field>
            <Field label="Received into"><select className="os-input" value={form.account} onChange={e => setForm({ ...form, account: e.target.value })}>{data.cash.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}</select></Field>
            {form.from === 'courier' && <Field label="Courier fees taken (EGP)"><input className="os-input" type="number" min="0" step="0.01" value={form.fee} onChange={e => setForm({ ...form, fee: e.target.value })} /></Field>}
            <Field label="Reference"><input className="os-input" value={form.reference} onChange={e => setForm({ ...form, reference: e.target.value })} /></Field>
          </div>}
          {form.kind === 'transfer' && <div className="os-grid2">
            <Field label="From"><select className="os-input" value={form.from} onChange={e => setForm({ ...form, from: e.target.value })}>{data.cash.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}</select></Field>
            <Field label="To"><select className="os-input" value={form.to} onChange={e => setForm({ ...form, to: e.target.value })}>{data.cash.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}</select></Field>
          </div>}
          {form.kind === 'owner' && <div className="os-grid2">
            <Field label="Direction"><select className="os-input" value={form.direction} onChange={e => setForm({ ...form, direction: e.target.value })}><option value="in">Owner puts money in</option><option value="out">Owner takes money out</option></select></Field>
            <Field label="Cash or bank account"><select className="os-input" value={form.account} onChange={e => setForm({ ...form, account: e.target.value })}>{data.cash.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}</select></Field>
          </div>}
          <Field label="Note"><input className="os-input" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} /></Field>
        </Modal>
      )}
      {route[0] === 'statement' && st && (
        <Drawer wide title={route[1] === 'courier' ? 'Courier' : (clients?.find(c => c.id === route[1])?.name || route[1])} sub="Client statement" onClose={() => { window.location.hash = '#/os/money'; }}
          actions={<button className="os-btn os-btn-ghost" onClick={() => printNow(<Statement title="Client statement" party={clients?.find(c => c.id === route[1])?.name} st={st} per={{}} />)}><Printer size={15} /> Print</button>}>
          <StatementTable st={st} />
        </Drawer>
      )}
    </>
  );
}

/* ================================================================== Invoices */
export function Invoices({ route, notify }) {
  const tab = ['sales', 'credit', 'bills'].includes(route[0]) ? route[0] : 'sales';
  const [q, setQ] = useState('');
  const [data] = useData(tab === 'bills' ? '/admin/bills' : `/admin/invoices?kind=${tab === 'credit' ? 'credit' : 'sale'}&q=${encodeURIComponent(q)}`, [tab, q]);
  const openId = route[1];
  const [inv] = useData(openId && tab !== 'bills' ? `/admin/invoices/${openId}` : null, [openId]);
  const list = tab === 'bills' ? (data || []).filter(b => !q || [b.id, b.supplierName, b.poId, b.supplierRef].join(' ').toLowerCase().includes(q.toLowerCase())) : data?.invoices || [];
  const bill = tab === 'bills' && openId ? list.find(b => b.id === openId) : null;
  const totals = useMemo(() => list.reduce((a, x) => ({ net: a.net + x.net, vat: a.vat + x.vat, gross: a.gross + (x.gross ?? x.total) }), { net: 0, vat: 0, gross: 0 }), [list]);
  return (
    <>
      <div className="os-head"><div><h1>Invoices</h1><p className="os-muted">Every studio and online sale gets a tax invoice; refunds get a credit note; stock received gets a supplier bill.</p></div>
        <div className="os-head-actions"><a className="os-btn" href="#/os/pos"><Receipt size={15} /> New sale at the till</a></div></div>
      <div className="os-tabs">{[['sales', 'Sales invoices'], ['credit', 'Credit notes'], ['bills', 'Supplier bills']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { window.location.hash = `#/os/invoices/${k}`; }}>{l}</button>)}</div>
      <div className="os-filters"><div className="os-search-in"><Search size={15} /><input className="os-input" placeholder={tab === 'bills' ? 'Bill, supplier or PO' : 'Invoice, order, client or phone'} value={q} onChange={e => setQ(e.target.value)} /></div></div>
      {!data ? <div className="os-loading" /> : (
        <section className="os-card os-flush">
          <table className="os-table">
            <thead><tr><th>Number</th><th>Date</th><th>{tab === 'bills' ? 'Supplier' : 'Client'}</th><th>{tab === 'bills' ? 'Purchase order' : 'Order'}</th><th className="r">Before VAT</th><th className="r">VAT</th><th className="r">Total</th>{tab === 'bills' && <th>Status</th>}</tr></thead>
            <tbody>{list.map(x => (
              <tr key={x.id} className="click" onClick={() => { window.location.hash = `#/os/invoices/${tab}/${x.id}`; }}>
                <td><b className="mono">{x.id}</b></td><td>{dateTime(x.date)}</td><td>{tab === 'bills' ? x.supplierName : x.customer?.name}{tab !== 'bills' && x.customer?.taxNo && <small>Tax no. {x.customer.taxNo}</small>}</td>
                <td className="mono">{tab === 'bills' ? (x.poId || x.supplierRef || '—') : x.orderId}</td><td className="r">{money(x.net)}</td><td className="r">{money(x.vat)}</td><td className="r"><b>{money(x.gross ?? x.total)}</b></td>
                {tab === 'bills' && <td><Badge tone={x.status === 'paid' ? 'green' : x.status === 'void' ? 'grey' : x.status === 'part_paid' ? 'amber' : 'red'}>{{ paid: 'Paid', part_paid: 'Part paid', open: 'To pay', void: 'Reversed' }[x.status] || x.status}</Badge></td>}
              </tr>
            ))}</tbody>
            {!!list.length && <tfoot><tr><td colSpan="4"><b>{list.length} documents</b></td><td className="r"><b>{money(totals.net)}</b></td><td className="r"><b>{money(totals.vat)}</b></td><td className="r"><b>{money(totals.gross)}</b></td>{tab === 'bills' && <td />}</tr></tfoot>}
          </table>
          {!list.length && <Empty>Nothing here yet.</Empty>}
        </section>
      )}
      {inv && tab !== 'bills' && (
        <Drawer wide title={inv.id} sub={`${dateTime(inv.date)} · ${inv.customer?.name || ''}`} onClose={() => { window.location.hash = `#/os/invoices/${tab}`; }}
          actions={<>
            <button className="os-btn" onClick={() => printNow(<InvoiceDoc inv={inv} />, 'A4')}><Printer size={15} /> Print A4</button>
            <button className="os-btn os-btn-ghost" onClick={() => printNow(<ReceiptDoc inv={inv} />, receiptPage(inv))}><Printer size={15} /> Print receipt (80 mm)</button>
            {inv.kind !== 'credit' && <a className="os-btn os-btn-ghost" target="_blank" rel="noreferrer" href={waLink(inv.customer?.phone, invoiceText(inv))}><MessageCircle size={15} /> <span>WhatsApp</span></a>}
            {inv.orderId && <a className="os-btn os-btn-ghost" href={`#/os/orders/${inv.orderId}`}><FileText size={15} /> Order</a>}
          </>}>
          <Preview><InvoiceDoc inv={inv} /></Preview>
        </Drawer>
      )}
      {bill && (
        <Drawer wide title={bill.id} sub={`${bill.supplierName} · ${dateTime(bill.date)}`} onClose={() => { window.location.hash = '#/os/invoices/bills'; }}
          actions={<a className="os-btn" href={`#/os/purchasing/supplier/${bill.supplierId}`}>Supplier account</a>}>
          <div className="os-mini">
            <p><span>Purchase order</span><b className="mono">{bill.poId || '—'}</b></p>
            <p><span>Supplier’s invoice number</span><b>{bill.supplierRef || '—'}</b></p>
            <p><span>Due</span><b>{day(bill.due)}</b></p>
            <p><span>Paid so far</span><b>{money(bill.paid || 0)} of {money(bill.total)}</b></p>
          </div>
          <table className="os-table"><thead><tr><th>Item</th><th className="r">Qty</th><th className="r">Unit cost</th><th className="r">Before VAT</th><th className="r">VAT</th></tr></thead>
            <tbody>{bill.lines.map((l, i) => <tr key={i}><td>{l.name}{l.sku && <small className="mono">{l.sku}</small>}</td><td className="r">{l.qty}</td><td className="r">{money(l.unit)}</td><td className="r">{money(l.net)}</td><td className="r">{money(l.vat)}</td></tr>)}</tbody>
            <tfoot><tr><td colSpan="3"><b>Total {money(bill.total)}</b></td><td className="r">{money(bill.net)}</td><td className="r">{money(bill.vat)}</td></tr></tfoot></table>
        </Drawer>
      )}
    </>
  );
}
