// The screens the studio works in every day: today, orders and bookings, the calendar,
// materials with the recipe of each bouquet, and the booking rules.
import { useEffect, useMemo, useState } from 'react';
import { Plus, Printer, MessageCircle, ChevronRight, ChevronLeft, Trash2, AlertTriangle, CalendarDays, Columns3, List as ListIcon } from 'lucide-react';
import { api, small } from '../lib/api.js';
import { useData, Badge, Stat, Thumb, Drawer, Bars, Empty, Field, Modal } from './ui.jsx';
import { getLang } from './lang.js';
import { queueSale, useOnline } from './offline.js';
import { printNow } from './print.jsx';
import { DEFAULT_ZONES_AR } from './zones.js';

export const w = (ar, en) => (getLang() === 'ar' ? ar : en);
const loc = () => (getLang() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB');
const money = n => { const v = Math.round((Number(n) || 0) * 100) / 100; return w(`${v.toLocaleString('en-US')} ج.م`, `EGP ${v.toLocaleString('en-US')}`); };
const day = (d, o = { weekday: 'short', day: 'numeric', month: 'short' }) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), o) : '—');
const at = iso => new Date(iso).toLocaleString(loc(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
const left = d => Math.round((Date.parse(`${d}T12:00:00Z`) - Date.parse(`${today()}T12:00:00Z`)) / 864e5);
const leftTxt = d => { const n = left(d); return n < 0 ? w(`فات بقاله ${-n} يوم`, `${-n} days ago`) : n === 0 ? w('النهاردة', 'Today') : n === 1 ? w('بكرة', 'Tomorrow') : w(`بعد ${n} يوم`, `in ${n} days`); };
const nm = l => w(l.nameAr || l.name, l.name);
const err = m => w({
  'Some materials are not enough for this order.': 'فيه خامات مش كفاية للأوردر ده.', 'Set the delivery fee first.': 'حددي مصاريف التوصيل الأول.', 'Choose the account the money went into.': 'اختاري الحساب اللي الفلوس دخلت فيه.', 'Enter an amount above zero.': 'اكتبي مبلغ أكبر من صفر.',
  'Please enter an Egyptian mobile number, like 010 1234 5678.': 'اكتبي رقم موبايل مصري صحيح.', 'Please add the name.': 'اكتبي اسم العميلة.', 'Please choose the date of the occasion.': 'اختاري تاريخ المناسبة.', 'Add at least one bouquet.': 'اختاري بوكيه واحد على الأقل.', 'This date has passed.': 'التاريخ ده عدّى.',
  'The new total is less than what the client already paid.': 'الإجمالي الجديد أقل من اللي العميلة دفعته.', 'This order is closed.': 'الأوردر ده مقفول.', 'This material is already on the list.': 'الخامة دي موجودة قبل كده.', 'Count this material to zero first.': 'صفّري الكمية الأول.',
  'The cost changes by itself when you receive a purchase. It can be typed only while the stock is zero.': 'التكلفة بتتحسب لوحدها لما تستلمي مشتريات. تقدري تكتبيها بإيدك لما الكمية تبقى صفر بس.',
}[m] || m, m);

export const ST = { new: ['مستني ديبوزيت', 'Waiting deposit', 'amber'], confirmed: ['محجوز', 'Reserved', 'blue'], making: ['بيتعمل', 'Being made', 'violet'], packed: ['جاهز', 'Ready', 'green'], out_for_delivery: ['مع المندوب', 'With courier', 'violet'], completed: ['اتسلّم', 'Delivered', 'grey'], cancelled: ['ملغي', 'Cancelled', 'red'], returned: ['مرتجع', 'Returned', 'red'] };
const Status = ({ s }) => <Badge tone={ST[s]?.[2]}>{w(ST[s]?.[0], ST[s]?.[1])}</Badge>;
export const EV = { wedding: ['فرح', 'Wedding'], engagement: ['خطوبة', 'Engagement'], fatiha: ['قراية فاتحة', 'Fatiha'], 'katb-ketab': ['كتب كتاب', 'Katb Ketab'], other: ['مناسبة تانية', 'Other'] };
const SRC = { website: ['الموقع', 'Website'], instagram: ['انستجرام', 'Instagram'], facebook: ['فيسبوك', 'Facebook'], whatsapp: ['واتساب', 'WhatsApp'], tiktok: ['تيك توك', 'TikTok'], phone: ['مكالمة', 'Phone'], walk_in: ['جت بنفسها', 'Walk-in'], referral: ['ترشيح', 'Referral'] };
const two = (m, k) => (m[k] ? w(m[k][0], m[k][1]) : k || '—');
const HIST = { ...ST, deposit: ['دفعت ديبوزيت', 'Deposit received'], balance: ['دفعت الباقي', 'Balance received'], edited: ['اتعدّل', 'Edited'] };
const OPEN = ['new', 'confirmed', 'making', 'packed', 'out_for_delivery'];
const paidOf = o => (o.payments || []).reduce((a, p) => a + p.amount, 0);
const owed = o => Math.max(0, Math.round((o.total - paidOf(o)) * 100) / 100);
const area = a => w(DEFAULT_ZONES_AR[a] || a, a);
const wa = (o, text) => `https://wa.me/${o.phone.replace(/\D/g, '').replace(/^0/, '20')}?text=${encodeURIComponent(text)}`;

/* ------------------------------------------------------------------ Today */
export function Today({ user }) {
  const [s] = useData('/admin/summary');
  if (!s) return <div className="os-loading" />;
  const late = s.due.filter(o => left(o.eventDate) < 0).length, soon = s.due.filter(o => { const n = left(o.eventDate); return n >= 0 && n <= 7; });
  return (
    <>
      <div className="os-head"><div><h1>{w(`أهلاً يا ${user.name.split(' ')[0]}`, `Hello ${user.name.split(' ')[0]}`)}</h1><p className="os-muted">{new Date().toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
        <div className="os-head-actions"><a className="os-btn os-btn-ghost" href="#/os/calendar"><CalendarDays size={16} /> {w('التقويم', 'Calendar')}</a><a className="os-btn" href="#/os/orders/new"><Plus size={16} /> {w('حجز جديد', 'New booking')}</a></div></div>
      {late > 0 && <p className="os-note red"><AlertTriangle size={16} /> {w(`${late} أوردر معاده فات ولسه ما اتسلمش.`, `${late} orders are past their date and not delivered.`)}</p>}
      <div className="os-stats">
        <Stat label={w('مستنيين ديبوزيت', 'Waiting for a deposit')} value={s.waitingDeposit} sub={w('كلميهم على واتساب', 'message them')} />
        <Stat label={w('بيتعمل دلوقتي', 'Being made')} value={s.making} sub={w(`${s.ready} جاهز للتسليم`, `${s.ready} ready`)} />
        <Stat label={w('ديبوزيتات معاكي', 'Deposits held')} value={money(s.held)} sub={w('أوردرات لسه ما اتسلمتش', 'orders not delivered yet')} />
        <Stat label={w('باقي هيتحصّل', 'Still to collect')} value={money(s.toCollect)} sub={w('عند التسليم', 'on delivery')} />
        <Stat label={w('أوردرات آخر ٣٠ يوم', 'Last 30 days')} value={money(s.month.revenue)} sub={w(`${s.month.orders} أوردر`, `${s.month.orders} orders`)} />
      </div>
      <div className="os-cols">
        <section className="os-card os-span2 os-flush">
          <div className="os-card-head os-pad"><h2>{w('اللي عليكي الأول', 'Due first')}</h2><span className="os-muted">{w(`${soon.length} خلال أسبوع`, `${soon.length} within a week`)}</span></div>
          {!s.due.length ? <Empty>{w('مفيش أوردرات مفتوحة. أول حجز هيظهر هنا.', 'No open orders. The first booking shows here.')}</Empty> : <ul className="os-due">{s.due.map(o => (
            <li key={o.id}><a href={`#/os/orders/${o.id}`}><span className={`os-when ${left(o.eventDate) <= 3 ? 'hot' : ''}`}><b>{day(o.eventDate, { day: 'numeric' })}</b><small>{day(o.eventDate, { month: 'short' })}</small></span><Thumb src={o.images[0]} size={48} /><span className="g"><b>{o.customer}</b><small>{two(EV, o.eventType)} · {leftTxt(o.eventDate)}</small></span><Status s={o.status} /><span className="r"><b>{money(o.total)}</b><small>{o.left ? w(`باقي ${money(o.left)}`, `${money(o.left)} left`) : w('مدفوع بالكامل', 'Paid')}</small></span></a></li>
          ))}</ul>}
        </section>
        <section className="os-card">
          <div className="os-card-head"><h2>{w('خامات قربت تخلص', 'Materials running low')}</h2><a className="os-link" href="#/os/materials">{w('الخامات', 'Materials')}</a></div>
          {s.lowStock.length ? <ul className="os-list">{s.lowStock.map(x => <li key={x.sku}><div><b>{x.name}</b></div><span className={x.available > 0 ? 'os-amber-t' : 'os-red-t'}>{x.available > 0 ? `${x.available} ${x.unit || ''}` : w('خلصت', 'Out')}</span></li>)}</ul> : <p className="os-muted">{w('لما تضيفي خاماتك وتحددي أقل كمية، هننبهك هنا.', 'Add your materials with a minimum and we warn you here.')}</p>}
        </section>
      </div>
      <section className="os-card"><div className="os-card-head"><h2>{w('الأوردرات في ٣٠ يوم', 'Orders in 30 days')}</h2><span className="os-legend"><span><i style={{ background: 'var(--os-ox)' }} />{w('الموقع', 'Website')}</span><span><i style={{ background: 'var(--os-gold)' }} />{w('حجز مباشر', 'Direct')}</span></span></div><Bars data={s.daily.map(d => ({ date: d.date, [w('الموقع', 'Website')]: d.online, [w('مباشر', 'Direct')]: d.boutique }))} keys={[w('الموقع', 'Website'), w('مباشر', 'Direct')]} colors={['var(--os-ox)', 'var(--os-gold)']} height={150} format={money} /></section>
    </>
  );
}

/* ------------------------------------------------------------------ Orders */
const NEXT = { new: ['confirmed', ['أكدي من غير ديبوزيت', 'Confirm without a deposit']], confirmed: ['making', ['ابدأي الشغل', 'Start making']], making: ['packed', ['البوكيه جاهز', 'Mark ready']], packed: ['out_for_delivery', ['سلّمي للمندوب', 'Give to courier']], out_for_delivery: ['completed', ['اتسلّم للعميلة', 'Delivered']] };
const nextOf = o => (o.status === 'packed' && o.fulfilment === 'pickup' ? ['completed', ['العميلة استلمت', 'Client received it']] : NEXT[o.status]);

export function Orders({ route, notify, user }) {
  const [orders, reload] = useData('/admin/orders');
  const [view, setView] = useState(() => { try { return localStorage.getItem('rg.os.view') || 'board'; } catch { return 'board'; } });
  const [tab, setTab] = useState('open'), [q, setQ] = useState('');
  const pickView = v => { setView(v); try { localStorage.setItem('rg.os.view', v); } catch { /* ignore */ } };
  const list = useMemo(() => (orders || []).filter(o => (tab === 'all' || q ? true : tab === 'open' ? OPEN.includes(o.status) : o.status === tab) && (!q || [o.id, o.customer, o.phone, o.area, ...o.lines.map(l => l.productSku)].join(' ').toLowerCase().includes(q.toLowerCase()))), [orders, tab, q]);
  if (!orders) return <div className="os-loading" />;
  const cur = orders.find(o => o.id === route[0]), close = () => { window.location.hash = '#/os/orders'; };
  const open = orders.filter(o => o.booking && OPEN.includes(o.status)).sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  const board = view === 'board' && !q && tab === 'open';
  return (
    <>
      <div className="os-head"><div><h1>{w('الأوردرات', 'Orders')}</h1><p className="os-muted">{w('الموقع وواتساب وانستجرام في مكان واحد، مترتبين بمعاد المناسبة.', 'Website, WhatsApp and Instagram in one place, by occasion date.')}</p></div><div className="os-head-actions"><a className="os-btn" href="#/os/orders/new"><Plus size={16} /> {w('حجز جديد', 'New booking')}</a></div></div>
      <div className="os-filters">
        <input className="os-input" placeholder={w('رقم الأوردر أو الاسم أو الموبايل أو كود البوكيه', 'Order, name, mobile or bouquet code')} value={q} onChange={e => setQ(e.target.value)} />
        <select className="os-input" value={tab} onChange={e => setTab(e.target.value)}><option value="open">{w('المفتوحة', 'Open')}</option>{Object.keys(ST).map(k => <option key={k} value={k}>{w(ST[k][0], ST[k][1])}</option>)}<option value="all">{w('الكل', 'All')}</option></select>
        <div className="os-seg"><button className={view === 'board' ? 'on' : ''} onClick={() => pickView('board')}><Columns3 size={14} /> {w('مراحل', 'Board')}</button><button className={view === 'list' ? 'on' : ''} onClick={() => pickView('list')}><ListIcon size={14} /> {w('قايمة', 'List')}</button></div>
      </div>
      {board ? <div className="os-board">{OPEN.map(k => { const l = open.filter(o => o.status === k); return <section key={k}><h2><Status s={k} /><em>{l.length}</em></h2>{l.map(o => <a key={o.id} href={`#/os/orders/${o.id}`} className={left(o.eventDate) <= 3 ? 'hot' : ''}><span className="os-row-between"><b>{day(o.eventDate)}</b><small>{leftTxt(o.eventDate)}</small></span><span className="os-bimgs">{o.lines.slice(0, 4).map((x, i) => <Thumb key={i} src={x.image} size={58} />)}</span><b>{o.customer}</b><small>{o.id} · {o.fulfilment === 'pickup' ? w('استلام', 'Pickup') : area(o.area)}</small><small className={owed(o) ? 'os-amber-t' : 'os-green-t'}>{owed(o) ? w(`باقي ${money(owed(o))}`, `${money(owed(o))} left`) : w('مدفوع بالكامل', 'Paid')}</small></a>)}{!l.length && <p className="os-muted">{w('فاضي', 'Empty')}</p>}</section>; })}</div>
        : <section className="os-card os-flush os-scroll"><table className="os-table"><thead><tr><th>{w('الأوردر', 'Order')}</th><th>{w('المناسبة', 'Occasion')}</th><th>{w('العميلة', 'Client')}</th><th>{w('البوكيهات', 'Bouquets')}</th><th>{w('جاية منين', 'Source')}</th><th>{w('المرحلة', 'Stage')}</th><th className="r">{w('الإجمالي', 'Total')}</th><th className="r">{w('الباقي', 'Left')}</th></tr></thead>
          <tbody>{list.slice(0, 200).map(o => <tr key={o.id} className="click" onClick={() => { window.location.hash = `#/os/orders/${o.id}`; }}><td><b>{o.id}</b><small>{at(o.createdAt)}</small></td><td>{o.eventDate ? day(o.eventDate) : '—'}<small>{o.eventType ? two(EV, o.eventType) : ''}</small></td><td>{o.customer}<small dir="ltr">{o.phone}</small></td><td><div className="os-thumbs">{o.lines.slice(0, 5).map((l, i) => <Thumb key={i} src={l.image} size={34} />)}</div></td><td>{two(SRC, o.source)}</td><td><Status s={o.status} /></td><td className="r">{money(o.total)}</td><td className="r">{o.booking && o.status !== 'cancelled' && o.status !== 'completed' ? money(owed(o)) : '—'}</td></tr>)}</tbody></table>{!list.length && <Empty>{w('مفيش أوردرات هنا.', 'No orders here.')}</Empty>}</section>}
      {route[0] === 'new' && <NewBooking notify={notify} date={route[1]} close={close} done={o => { reload(); window.location.hash = o ? `#/os/orders/${o.id}` : '#/os/orders'; }} user={user} />}
      {cur && <OrderDrawer key={cur.id} o={cur} notify={notify} reload={reload} close={close} />}
    </>
  );
}

function PayFields({ v, set, accounts, methods = ['cash', 'instapay', 'wallet', 'card'] }) {
  const M = { cash: ['كاش', 'Cash'], instapay: ['إنستاباي', 'InstaPay'], wallet: ['محفظة', 'Wallet'], card: ['كارت', 'Card'] }, list = accounts.filter(a => a.method === v.method);
  return <><div className="os-seg">{methods.map(m => <button type="button" key={m} className={v.method === m ? 'on' : ''} onClick={() => set({ ...v, method: m, account: '' })}>{w(M[m][0], M[m][1])}</button>)}</div>
    {list.length > 1 && <Field label={w('دخلت في حساب', 'Into account')}><select className="os-input" value={v.account || ''} onChange={e => set({ ...v, account: e.target.value })}><option value="">—</option>{list.map(a => <option key={a.id} value={a.id}>{w(a.nameAr || a.name, a.name)}</option>)}</select></Field>}
    {v.method !== 'cash' && <Field label={w('رقم العملية (اختياري)', 'Reference (optional)')}><input className="os-input" value={v.ref || ''} onChange={e => set({ ...v, ref: e.target.value })} /></Field>}</>;
}

function OrderDrawer({ o, notify, reload, close }) {
  const [till] = useData('/admin/till'), [box, setBox] = useState(''), [f, setF] = useState({}), [busy, setBusy] = useState(false), [short, setShort] = useState(null);
  const accounts = till?.accounts || [], rest = owed(o), need = Math.max(0, Math.round((o.depositDue - paidOf(o)) * 100) / 100), shut = ['completed', 'cancelled', 'returned'].includes(o.status) || !o.booking, nx = o.booking && nextOf(o), first = o.customer.split(/\s+/)[0];
  const run = async (fn, ok) => { setBusy(true); try { await fn(); notify(ok); setBox(''); setShort(null); reload(); } catch (e) { const d = e.data || {}; if (d.short) { setShort(d.short); setBox('short'); } else if (d.needs === 'shipping') openEdit(); else if (d.needs === 'balance') { setF({ method: 'cash' }); setBox('finish'); } notify(err(e.message), 'err'); } setBusy(false); };
  const move = (status, more = {}) => run(() => api(`/admin/orders/${o.id}`, { method: 'PATCH', body: { status, ...more } }), w(`${o.id}: ${ST[status][0]}`, `${o.id}: ${ST[status][1]}`));
  const openPay = () => { setF({ amount: need || rest, method: 'instapay' }); setBox('pay'); };
  const openEdit = () => { setF({ eventDate: o.eventDate, eventType: o.eventType, fulfilment: o.fulfilment, area: o.area, address: o.address, shipping: o.shippingTbd ? '' : o.shipping, discount: o.discount || '', note: o.note, internal: o.internal || '', cardText: o.cardText || '', prices: o.lines.map(l => l.price) }); setBox('edit'); };
  const go = () => { if (nx[0] === 'completed' && rest > 0) { setF({ method: 'cash' }); setBox('finish'); } else move(nx[0]); };
  const T = {
    [w('اطلبي الديبوزيت', 'Ask for the deposit')]: need > 0 && w(`أهلاً ${first}، أوردرك ${o.id} اتسجل ليوم ${day(o.eventDate, { weekday: 'long', day: 'numeric', month: 'long' })}. الديبوزيت ${money(need)} عشان نحجز المعاد ونبدأ الشغل.${accounts.filter(a => a.number).map(a => `\n${a.nameAr || a.name}: ${a.number}`).join('')}`, `Hello ${first}, your order ${o.id} is in for ${day(o.eventDate)}. The deposit is ${money(need)}.`),
    [w('أكدي الحجز', 'Confirm booking')]: o.status === 'confirmed' && w(`أهلاً ${first}، الديبوزيت وصل ومعادك ${day(o.eventDate, { weekday: 'long', day: 'numeric', month: 'long' })} اتحجز. الباقي ${money(rest)} عند الاستلام.`, `Hello ${first}, we have the deposit and your date is reserved. ${money(rest)} is left on receipt.`),
    [w('البوكيه جاهز', 'It is ready')]: o.status === 'packed' && w(`أهلاً ${first}، بوكيهك جاهز.${rest ? ` الباقي ${money(rest)}.` : ''}`, `Hello ${first}, your bouquet is ready.${rest ? ` ${money(rest)} is left.` : ''}`),
    [w('ابعتي لينك المتابعة', 'Send the tracking link')]: o.key && w(`أهلاً ${first}، تقدري تتابعي أوردرك من هنا:\n${window.location.origin}/order/${o.id}?k=${o.key}`, `Hello ${first}, follow your order here:\n${window.location.origin}/en/order/${o.id}?k=${o.key}`),
  };
  return (
    <Drawer wide title={o.id} sub={`${at(o.createdAt)} · ${two(SRC, o.source)}${o.campaign ? ` · ${o.campaign}` : ''}`} onClose={close} actions={o.booking && !shut ? <>
      {need > 0 || (o.status === 'new' && rest > 0) ? <button className="os-btn" onClick={openPay}>{w('سجّلي الديبوزيت', 'Record the deposit')}</button> : null}
      {nx && <button className={`os-btn ${o.status === 'new' ? 'os-btn-ghost' : ''}`} disabled={busy} onClick={go}>{w(nx[1][0], nx[1][1])}</button>}
      {o.status !== 'new' && need === 0 && rest > 0 && <button className="os-btn os-btn-ghost" onClick={openPay}>{w('سجّلي دفعة', 'Record a payment')}</button>}
      <button className="os-btn os-btn-ghost" onClick={openEdit}>{w('تعديل', 'Edit')}</button>
      <button className="os-btn os-btn-ghost" onClick={() => printNow(<WorkCard o={o} />, 'A5')}><Printer size={15} /> {w('ورقة الشغل', 'Work card')}</button>
      <button className="os-btn os-btn-ghost danger" onClick={() => { setF({ deposit: '', materialsBack: false, reason: '' }); setBox('cancel'); }}>{w('إلغاء الأوردر', 'Cancel order')}</button>
    </> : o.invoiceId ? <a className="os-btn os-btn-ghost" href={`#/os/invoices/sales/${o.invoiceId}`}>{w('الفاتورة', 'Invoice')} {o.invoiceId}</a> : null}>
      <div className="os-otop"><div><Status s={o.status} /><h2>{o.eventDate ? day(o.eventDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : at(o.createdAt)}</h2><p className="os-muted">{o.eventType ? `${two(EV, o.eventType)}${shut ? '' : ` · ${leftTxt(o.eventDate)}`}` : ''}</p></div>
        {o.booking && <dl><div><dt>{w('الإجمالي', 'Total')}</dt><dd>{money(o.total)}</dd></div><div><dt>{w('اتدفع', 'Paid')}</dt><dd>{money(paidOf(o))}</dd></div><div className="hi"><dt>{w('الباقي', 'Left')}</dt><dd>{money(rest)}</dd></div></dl>}</div>
      <div className="os-block"><h4>{w('البوكيهات', 'Bouquets')}</h4>
        {o.lines.map((l, i) => <div key={i} className="os-line"><Thumb src={l.image} size={84} /><div><b>{nm(l)}</b><small>{l.productSku}</small>{l.note && <small className="os-amber-t">{l.note}</small>}</div><span>{l.qty} × {money(l.price)}</span></div>)}
        <div className="os-totals">{o.discount > 0 && <p><span>{w('خصم', 'Discount')}</span><span>−{money(o.discount)}</span></p>}{o.fulfilment === 'delivery' && <p><span>{w('التوصيل', 'Delivery')}</span><span>{o.shippingTbd ? <button className="os-link" onClick={openEdit}>{w('حددي المصاريف', 'Set the fee')}</button> : money(o.shipping)}</span></p>}{o.booking && <p><span>{w('الديبوزيت المطلوب', 'Deposit due')}</span><span>{money(o.depositDue)}</span></p>}</div></div>
      <div className="os-block os-grid2"><div><h4>{w('العميلة', 'Client')}</h4><p>{o.customer}<br /><bdi>{o.phone}</bdi><br />{o.fulfilment === 'pickup' ? w('هتستلم بنفسها', 'Picks it up') : [area(o.area), o.address].filter(Boolean).join('، ')}</p></div>
        <div><h4>{w('كلميها على واتساب', 'WhatsApp')}</h4><div className="os-was">{Object.entries(T).filter(([, v]) => v).map(([k, v]) => <a key={k} className="os-link" href={wa(o, v)} target="_blank" rel="noreferrer"><MessageCircle size={14} /> {k}</a>)}<a className="os-link" href={wa(o, '')} target="_blank" rel="noreferrer"><MessageCircle size={14} /> {w('محادثة عادية', 'Open the chat')}</a></div></div></div>
      {(o.cardText || o.note || o.internal) && <div className="os-block">{o.cardText && <><h4>{w('كلام الكارت', 'Card')}</h4><p>{o.cardText}</p></>}{o.note && <><h4>{w('ملاحظات العميلة', 'Client notes')}</h4><p>{o.note}</p></>}{o.internal && <><h4>{w('ملاحظات داخلية', 'Internal')}</h4><p>{o.internal}</p></>}</div>}
      {o.payments?.length > 0 && <div className="os-block"><h4>{w('المدفوعات', 'Payments')}</h4>{o.payments.map(p => <div key={p.id} className="os-line"><div><b>{money(p.amount)}</b><small>{p.kind === 'deposit' ? w('ديبوزيت', 'Deposit') : w('باقي', 'Balance')} · {p.name}{p.ref ? ` · ${p.ref}` : ''}</small></div><small>{at(p.at)}</small></div>)}{o.depositOutcome && <p className="os-muted">{o.depositOutcome === 'keep' ? w('الديبوزيت اتحتفظ بيه', 'Deposit kept') : w('الفلوس رجعت للعميلة', 'Money returned')}</p>}</div>}
      {o.materials?.length > 0 && <div className="os-block"><h4>{w('الخامات اللي اتسحبت', 'Materials used')} · {money(o.materialsCost)}</h4><p className="os-muted">{o.materials.map(m => `${m.name} ${m.qty} ${m.unit}`).join('، ')}</p></div>}
      <div className="os-block"><h4>{w('اللي حصل', 'Timeline')}</h4><ol className="os-timeline">{[...o.history].reverse().map((x, i) => <li key={i}><b>{two(HIST, x.status)}</b><small>{at(x.at)} · {x.by === 'storefront' ? w('الموقع', 'Website') : x.by}{x.note ? ` · ${x.note}` : ''}</small></li>)}</ol></div>

      {box === 'pay' && <Modal title={need > 0 ? w('تسجيل الديبوزيت', 'Record the deposit') : w('تسجيل دفعة', 'Record a payment')} onClose={() => setBox('')} actions={<button className="os-btn" disabled={busy || !(Number(f.amount) > 0)} onClick={() => run(() => api(`/admin/orders/${o.id}/payments`, { method: 'POST', body: f }), w('الدفعة اتسجلت', 'Payment recorded'))}>{w(`سجّلي ${money(f.amount)}`, `Record ${money(f.amount)}`)}</button>}><Field label={w('المبلغ', 'Amount')} hint={w(`الباقي على الأوردر ${money(rest)}`, `${money(rest)} left on the order`)}><input className="os-input os-input-lg" type="number" min="0" step="any" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></Field><PayFields v={f} set={setF} accounts={accounts} /></Modal>}
      {box === 'finish' && <Modal title={w(`باقي ${money(rest)}`, `${money(rest)} left`)} onClose={() => setBox('')} actions={<><button className="os-btn" disabled={busy} onClick={() => move('completed', { collect: f })}>{w('استلمت الباقي، اقفلي الأوردر', 'Collected, close the order')}</button>{o.fulfilment === 'delivery' && <button className="os-btn os-btn-ghost" disabled={busy} onClick={() => move('completed', { courier: true })}>{w('الفلوس مع شركة الشحن', 'The courier has the money')}</button>}</>}><p>{w('الباقي اتدفع إزاي؟', 'How was the rest paid?')}</p><PayFields v={f} set={setF} accounts={accounts} /></Modal>}
      {box === 'short' && short && <Modal title={w('خامات ناقصة', 'Materials missing')} onClose={() => setBox('')} actions={<><button className="os-btn" disabled={busy} onClick={() => move('making', { force: true })}>{w('ابدأي بالموجود', 'Start with what is there')}</button><a className="os-btn os-btn-ghost" href="#/os/materials">{w('روحي للخامات', 'Go to materials')}</a></>}><table className="os-table"><tbody>{short.map(s => <tr key={s.sku}><td>{s.name}</td><td>{w(`محتاجة ${s.need} ${s.unit}`, `Needs ${s.need} ${s.unit}`)}</td><td className="os-red-t">{w(`موجود ${s.have}`, `${s.have} there`)}</td></tr>)}</tbody></table></Modal>}
      {box === 'cancel' && <Modal title={w(`إلغاء ${o.id}؟`, `Cancel ${o.id}?`)} onClose={() => setBox('')} actions={<button className="os-btn" disabled={busy || (paidOf(o) > 0 && !f.deposit)} onClick={() => move('cancelled', f)}>{w('إلغاء الأوردر', 'Cancel the order')}</button>}>
        {paidOf(o) > 0 && <Field label={w(`العميلة دفعت ${money(paidOf(o))}. هيحصل فيهم إيه؟`, `The client paid ${money(paidOf(o))}. What happens to it?`)}><div className="os-seg"><button className={f.deposit === 'refund' ? 'on' : ''} onClick={() => setF({ ...f, deposit: 'refund' })}>{w('رجعتهم للعميلة', 'I returned it')}</button><button className={f.deposit === 'keep' ? 'on' : ''} onClick={() => setF({ ...f, deposit: 'keep' })}>{w('هنحتفظ بيهم', 'We keep it')}</button></div></Field>}
        {o.materialsCost > 0 && <label className="os-check"><input type="checkbox" checked={f.materialsBack} onChange={e => setF({ ...f, materialsBack: e.target.checked })} /> {w('رجّعي الخامات للمخزن', 'Put the materials back')}</label>}
        <Field label={w('السبب (اختياري)', 'Reason (optional)')}><input className="os-input" value={f.reason} onChange={e => setF({ ...f, reason: e.target.value })} /></Field></Modal>}
      {box === 'edit' && <Modal title={w('تعديل الأوردر', 'Edit the order')} onClose={() => setBox('')} actions={<button className="os-btn" disabled={busy} onClick={() => run(() => api(`/admin/orders/${o.id}`, { method: 'PUT', body: f }), w('اتحفظ', 'Saved'))}>{w('احفظي', 'Save')}</button>}>
        <div className="os-grid2"><Field label={w('تاريخ المناسبة', 'Occasion date')}><input className="os-input" type="date" value={f.eventDate} onChange={e => setF({ ...f, eventDate: e.target.value })} /></Field><Field label={w('المناسبة', 'Occasion')}><select className="os-input" value={f.eventType} onChange={e => setF({ ...f, eventType: e.target.value })}>{Object.keys(EV).map(k => <option key={k} value={k}>{two(EV, k)}</option>)}</select></Field></div>
        <Receive f={f} setF={setF} />
        <div className="os-grid2">{f.fulfilment === 'delivery' && <Field label={w('مصاريف التوصيل', 'Delivery fee')}><input className="os-input" type="number" min="0" value={f.shipping} onChange={e => setF({ ...f, shipping: e.target.value })} /></Field>}<Field label={w('خصم', 'Discount')}><input className="os-input" type="number" min="0" value={f.discount} onChange={e => setF({ ...f, discount: e.target.value })} /></Field></div>
        {o.lines.map((l, i) => <Field key={i} label={w(`سعر ${nm(l)} (${l.productSku})`, `Price of ${l.name} (${l.productSku})`)}><input className="os-input" type="number" min="0" value={f.prices[i]} onChange={e => setF({ ...f, prices: f.prices.map((p, j) => (j === i ? e.target.value : p)) })} /></Field>)}
        <Field label={w('كلام الكارت', 'Card')}><input className="os-input" value={f.cardText} onChange={e => setF({ ...f, cardText: e.target.value })} /></Field><Field label={w('ملاحظات العميلة', 'Client notes')}><textarea className="os-input" rows="2" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></Field><Field label={w('ملاحظات داخلية، العميلة مش بتشوفها', 'Internal notes')}><textarea className="os-input" rows="2" value={f.internal} onChange={e => setF({ ...f, internal: e.target.value })} /></Field></Modal>}
    </Drawer>
  );
}
const Receive = ({ f, setF }) => <><div className="os-seg">{[['delivery', w('توصيل', 'Delivery')], ['pickup', w('استلام', 'Pickup')]].map(([k, l]) => <button type="button" key={k} className={f.fulfilment === k ? 'on' : ''} onClick={() => setF({ ...f, fulfilment: k })}>{l}</button>)}</div>{f.fulfilment === 'delivery' && <div className="os-grid2 os-mt"><Field label={w('المحافظة', 'Governorate')}><select className="os-input" value={f.area} onChange={e => setF({ ...f, area: e.target.value })}><option value="">—</option>{Object.keys(DEFAULT_ZONES_AR).map(k => <option key={k} value={k}>{area(k)}</option>)}</select></Field><Field label={w('العنوان', 'Address')}><input className="os-input" value={f.address} onChange={e => setF({ ...f, address: e.target.value })} /></Field></div>}</>;

function WorkCard({ o }) {
  return <div className="wk" dir="rtl"><header><b>{o.id}</b><span>{new Date(`${o.eventDate}T12:00:00Z`).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span></header><p>{o.customer} · <bdi>{o.phone}</bdi> · {EV[o.eventType]?.[0]} · {o.fulfilment === 'pickup' ? 'استلام' : `توصيل ${DEFAULT_ZONES_AR[o.area] || o.area}، ${o.address}`}</p>{o.lines.map((l, i) => <div key={i} className="wk-l">{l.image && <img src={l.image} alt="" />}<div><b>{l.nameAr || l.name}</b><p>{l.productSku} × {l.qty}</p>{l.note && <p>ملاحظة: {l.note}</p>}</div></div>)}{o.cardText && <p><b>الكارت:</b> {o.cardText}</p>}{o.note && <p><b>ملاحظات:</b> {o.note}</p>}{o.internal && <p><b>داخلي:</b> {o.internal}</p>}<footer>الباقي للتحصيل: <b>{owed(o).toLocaleString('en-US')} ج.م</b></footer></div>;
}

/* ------------------------------------------------------------------ New booking, works without internet too */
function NewBooking({ notify, close, done, date }) {
  const [stock] = useData('/admin/stock'), [clients] = useData('/admin/till/clients'), [till] = useData('/admin/till'), [rules] = useData('/admin/settings'), online = useOnline();
  const [f, setF] = useState({ name: '', phone: '', area: '', address: '', fulfilment: 'delivery', eventDate: /^\d{4}-/.test(date || '') ? date : '', eventType: 'wedding', source: 'whatsapp', shipping: '', discount: '', cardText: '', note: '' });
  const [lines, setLines] = useState([]), [q, setQ] = useState(''), [dep, setDep] = useState({ on: false, amount: '', method: 'instapay' }), [busy, setBusy] = useState(false);
  if (!stock || !clients || !till || !rules) return <Drawer wide title={w('حجز جديد', 'New booking')} onClose={close}><div className="os-loading" /></Drawer>;
  const set = (k, v) => setF(x => ({ ...x, [k]: v })), items = stock.filter(r => !r.isMaterial && r.status !== 'archived'), s = q.trim().toLowerCase();
  const show = items.filter(r => !s || `${r.productSku} ${r.name} ${r.nameAr}`.toLowerCase().includes(s)).slice(0, s ? 24 : 12);
  const match = f.phone.length >= 7 && clients.find(c => c.phone.replace(/\D/g, '').endsWith(f.phone.replace(/\D/g, '').slice(-10)) && f.phone.replace(/\D/g, '').length >= 10);
  const sub = lines.reduce((a, l) => a + (Number(l.price) || 0) * l.qty, 0), after = Math.max(0, sub - (Number(f.discount) || 0)), want = Math.round(after * (rules.booking?.depositPct ?? 40) / 100), zone = rules.deliveryZones?.find(z => z.area === f.area);
  const save = async () => {
    const body = { customer: { name: f.name || match?.name, phone: f.phone, area: f.area, address: f.address }, fulfilment: f.fulfilment, eventDate: f.eventDate, eventType: f.eventType, source: f.source, shipping: f.shipping, discount: f.discount, cardText: f.cardText, note: f.note, payment: dep.method, lines: lines.map(l => ({ sku: l.sku, qty: l.qty, price: l.price, note: l.note, ...(l.custom ? { name: l.label } : {}) })), ...(dep.on ? { deposit: { amount: Number(dep.amount) || want, method: dep.method, account: dep.account, ref: dep.ref } } : {}) };
    const offline = () => { const x = queueSale(body, '/admin/orders'); notify(w(`مفيش نت: الحجز اتحفظ على الجهاز (${x.id}) وهيترفع لوحده`, `No internet: saved on this device (${x.id}), it uploads by itself`)); done(); };
    if (!navigator.onLine) { if (!body.customer.name || !/^01[0125]\d{8}$/.test(f.phone.replace(/\D/g, '')) || !f.eventDate) { notify(w('الاسم وموبايل صحيح وتاريخ المناسبة لازم يتكتبوا.', 'Name, a valid mobile and the date are needed.'), 'err'); return; } offline(); return; }
    setBusy(true);
    try { const o = await api('/admin/orders', { method: 'POST', body }); notify(w(`${o.id} اتسجل`, `${o.id} saved`)); done(o); } catch (e) { if (e.offline) offline(); else notify(err(e.message), 'err'); }
    setBusy(false);
  };
  return (
    <Drawer wide title={w('حجز جديد', 'New booking')} sub={online ? w('من واتساب أو انستجرام أو مكالمة', 'From WhatsApp, Instagram or a call') : w('مفيش نت: هيتحفظ على الجهاز ويترفع لوحده', 'No internet: saved here, uploaded later')} onClose={close} actions={<><button className="os-btn" disabled={busy || !lines.length} onClick={save}>{w(`سجّلي الحجز · ${money(after + (Number(f.shipping) || 0))}`, `Save booking · ${money(after + (Number(f.shipping) || 0))}`)}</button></>}>
      <div className="os-block"><h4>{w('١. البوكيه', '1. Bouquet')}</h4><input className="os-input" value={q} onChange={e => setQ(e.target.value)} placeholder={w('اكتبي الكود أو الاسم، زي W-07', 'Code or name, like W-07')} />
        <div className="os-picks">{show.map(r => <button type="button" key={r.sku} onClick={() => { setLines(l => (!r.custom && l.some(x => x.sku === r.sku) ? l.map(x => (x.sku === r.sku ? { ...x, qty: x.qty + 1 } : x)) : [...l, { key: Date.now(), sku: r.sku, code: r.productSku, label: r.custom ? '' : nm(r), custom: r.custom, image: r.image, price: r.price || '', qty: 1, note: '' }])); setQ(''); }}>{r.image ? <img src={small(r.image)} alt="" /> : <span className="os-plus"><Plus size={22} /></span>}<small>{r.custom ? w('طلب خاص', 'Custom') : r.productSku}</small></button>)}</div>
        {lines.map((l, i) => { const up = p => setLines(a => a.map((x, j) => (j === i ? { ...x, ...p } : x))); return <div key={l.key} className="os-bline">{l.image ? <Thumb src={l.image} size={56} /> : null}<div className="g">{l.custom ? <input className="os-input" value={l.label} placeholder={w('وصف الطلب الخاص', 'Describe it')} onChange={e => up({ label: e.target.value })} /> : <b>{l.label} <small>{l.code}</small></b>}<input className="os-input" value={l.note} placeholder={w('ملاحظة على البوكيه', 'Note')} onChange={e => up({ note: e.target.value })} /></div><label>{w('العدد', 'Qty')}<input className="os-input os-input-sm" type="number" min="1" value={l.qty} onChange={e => up({ qty: Math.max(1, +e.target.value || 1) })} /></label><label>{w('السعر', 'Price')}<input className="os-input os-input-sm" type="number" min="0" value={l.price} onChange={e => up({ price: e.target.value })} /></label><button className="os-ibtn" aria-label={w('شيلي', 'Remove')} onClick={() => setLines(a => a.filter((_, j) => j !== i))}><Trash2 size={16} /></button></div>; })}</div>
      <div className="os-block"><h4>{w('٢. المناسبة', '2. Occasion')}</h4><div className="os-grid2"><Field label={w('التاريخ', 'Date')} hint={f.eventDate ? leftTxt(f.eventDate) : ''}><input className="os-input" type="date" min={today()} value={f.eventDate} onChange={e => set('eventDate', e.target.value)} /></Field><Field label={w('النوع', 'Type')}><select className="os-input" value={f.eventType} onChange={e => set('eventType', e.target.value)}>{Object.keys(EV).map(k => <option key={k} value={k}>{two(EV, k)}</option>)}</select></Field></div>{f.eventDate && left(f.eventDate) >= 0 && left(f.eventDate) < (rules.booking?.leadDays || 0) && <p className="os-warn"><AlertTriangle size={14} /> {w(`أقل من ${rules.booking.leadDays} أيام. تقدري تسجليه لو هتلحقي.`, `Less than ${rules.booking.leadDays} days.`)}</p>}</div>
      <div className="os-block"><h4>{w('٣. العميلة', '3. Client')}</h4><div className="os-grid2"><Field label={w('الموبايل', 'Mobile')} hint={match ? w(`عميلة قبل كده: ${match.name}`, `Known client: ${match.name}`) : ''}><input className="os-input" dir="ltr" inputMode="tel" value={f.phone} onChange={e => set('phone', e.target.value)} /></Field><Field label={w('الاسم', 'Name')}><input className="os-input" value={f.name} placeholder={match?.name || ''} onChange={e => set('name', e.target.value)} /></Field><Field label={w('جاية منين', 'Source')}><select className="os-input" value={f.source} onChange={e => set('source', e.target.value)}>{Object.keys(SRC).filter(k => k !== 'website').map(k => <option key={k} value={k}>{two(SRC, k)}</option>)}</select></Field></div><Receive f={f} setF={setF} /></div>
      <div className="os-block"><h4>{w('٤. الفلوس', '4. Money')}</h4><div className="os-grid2">{f.fulfilment === 'delivery' && <Field label={w('مصاريف التوصيل', 'Delivery fee')} hint={w('سيبيها فاضية لو لسه ما اتفقتوش', 'Leave empty if not agreed')}><input className="os-input" type="number" min="0" value={f.shipping} placeholder={zone?.fee ?? ''} onChange={e => set('shipping', e.target.value)} /></Field>}<Field label={w('خصم', 'Discount')}><input className="os-input" type="number" min="0" value={f.discount} onChange={e => set('discount', e.target.value)} /></Field></div>
        <label className="os-check"><input type="checkbox" checked={dep.on} onChange={e => setDep({ ...dep, on: e.target.checked, amount: dep.amount || want })} /> {w('الديبوزيت وصل', 'The deposit is in')} ({money(want)})</label>{dep.on && <div className="os-paybox"><Field label={w('المبلغ', 'Amount')}><input className="os-input" type="number" min="0" value={dep.amount} onChange={e => setDep({ ...dep, amount: e.target.value })} /></Field><PayFields v={dep} set={setDep} accounts={till.accounts} /></div>}</div>
      <div className="os-block"><div className="os-grid2"><Field label={w('كلام الكارت', 'Card')}><input className="os-input" value={f.cardText} onChange={e => set('cardText', e.target.value)} /></Field><Field label={w('ملاحظات', 'Notes')}><input className="os-input" value={f.note} onChange={e => set('note', e.target.value)} /></Field></div></div>
    </Drawer>
  );
}

/* ------------------------------------------------------------------ Calendar */
export function Calendar({ notify, user }) {
  const [orders] = useData('/admin/orders'), [st, reload] = useData('/admin/settings');
  const [m, setM] = useState(() => today().slice(0, 7)), [d, setD] = useState('');
  if (!orders || (!st && user.role !== 'sales')) return <div className="os-loading" />;
  const b = st?.booking || { blocked: [], maxPerDay: 0 }, first = new Date(`${m}-01T12:00:00Z`), pad = (first.getUTCDay() + 1) % 7, n = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const go = k => { const x = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + k, 1)); setM(x.toISOString().slice(0, 7)); setD(''); };
  const on = x => orders.filter(o => o.eventDate === x && !['cancelled', 'returned'].includes(o.status)), full = ['owner', 'developer'].includes(user.role), ar = getLang() === 'ar';
  const block = async x => { try { await api('/admin/booking', { method: 'PUT', body: { blocked: b.blocked.includes(x) ? b.blocked.filter(k => k !== x) : [...b.blocked, x] } }); notify(b.blocked.includes(x) ? w('اليوم اتفتح', 'Day opened') : w('اليوم اتقفل على الموقع', 'Day closed on the website')); reload(); } catch (e) { notify(err(e.message), 'err'); } };
  const P = ar ? ChevronRight : ChevronLeft, N = ar ? ChevronLeft : ChevronRight;
  return (
    <>
      <div className="os-head"><div><h1>{w('التقويم', 'Calendar')}</h1><p className="os-muted">{w('دوسي على أي يوم تشوفي أوردراته أو تقفليه على الموقع.', 'Tap a day to see its orders or close it on the website.')}</p></div><div className="os-head-actions"><button className="os-btn os-btn-ghost" onClick={() => go(-1)} aria-label={w('الشهر اللي فات', 'Previous')}><P size={16} /></button><b className="os-month">{first.toLocaleDateString(loc(), { month: 'long', year: 'numeric' })}</b><button className="os-btn os-btn-ghost" onClick={() => go(1)} aria-label={w('الشهر الجاي', 'Next')}><N size={16} /></button></div></div>
      <div className="os-calwrap"><div className="os-month-grid">{[6, 0, 1, 2, 3, 4, 5].map(k => <span key={k} className="h">{new Date(Date.UTC(2026, 1, 1 + k)).toLocaleDateString(loc(), { weekday: 'short' })}</span>)}{Array.from({ length: pad }, (_, i) => <i key={i} />)}{Array.from({ length: n }, (_, i) => { const x = `${m}-${String(i + 1).padStart(2, '0')}`, l = on(x), q = l.reduce((a, o) => a + o.lines.reduce((c, k) => c + k.qty, 0), 0), shut = b.blocked.includes(x), fullDay = b.maxPerDay > 0 && q >= b.maxPerDay; return <button key={x} className={`${x === today() ? 'now' : ''} ${x === d ? 'on' : ''} ${shut ? 'shut' : ''}`} onClick={() => setD(x)}><b>{i + 1}</b>{shut && <small>{w('مقفول', 'Closed')}</small>}{fullDay && !shut && <small>{w('كامل', 'Full')}</small>}<span>{l.slice(0, 4).map(o => <Thumb key={o.id} src={o.lines[0]?.image} size={30} />)}{l.length > 4 && <small>+{l.length - 4}</small>}</span></button>; })}</div>
        <aside className="os-card">{!d ? <p className="os-muted">{w('اختاري يوم.', 'Choose a day.')}</p> : <><h2>{day(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>{on(d).map(o => <a key={o.id} className="os-line" href={`#/os/orders/${o.id}`}><Thumb src={o.lines[0]?.image} size={48} /><div><b>{o.customer}</b><small>{o.id} · {two(EV, o.eventType)}</small></div><Status s={o.status} /></a>)}{!on(d).length && <p className="os-muted">{w('مفيش أوردرات في اليوم ده.', 'No orders on this day.')}</p>}<div className="os-was">{d >= today() && <a className="os-btn" href={`#/os/orders/new/${d}`}><Plus size={15} /> {w('حجز في اليوم ده', 'Book this day')}</a>}{full && d >= today() && <button className="os-btn os-btn-ghost" onClick={() => block(d)}>{b.blocked.includes(d) ? w('افتحي اليوم', 'Open the day') : w('اقفلي اليوم على الموقع', 'Close it on the website')}</button>}</div></>}</aside></div>
    </>
  );
}

/* ------------------------------------------------------------------ Booking rules */
export function BookingRules({ notify }) {
  const [s, reload] = useData('/admin/settings'), [f, setF] = useState(null);
  if (!s) return null;
  const v = f || s.booking, save = async () => { try { await api('/admin/booking', { method: 'PUT', body: { depositPct: v.depositPct, leadDays: v.leadDays, maxPerDay: v.maxPerDay } }); notify(w('القواعد اتحفظت وظهرت على الموقع', 'Saved, and live on the website')); setF(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  return <section className="os-card"><div className="os-card-head"><h2>{w('قواعد الحجز', 'Booking rules')}</h2>{f && <button className="os-btn os-btn-sm" onClick={save}>{w('احفظي', 'Save')}</button>}</div><div className="os-grid3"><Field label={w('الديبوزيت ٪', 'Deposit %')} hint={w('من تمن البوكيه', 'of the bouquet price')}><input className="os-input" type="number" min="0" max="100" value={v.depositPct} onChange={e => setF({ ...v, depositPct: e.target.value })} /></Field><Field label={w('أقل عدد أيام قبل المناسبة', 'Days needed before the date')} hint={w('الموقع بيرفض أقرب من كده', 'the website refuses less')}><input className="os-input" type="number" min="0" value={v.leadDays} onChange={e => setF({ ...v, leadDays: e.target.value })} /></Field><Field label={w('أقصى عدد بوكيهات في اليوم', 'Most bouquets a day')} hint={w('صفر = من غير حد', '0 = no limit')}><input className="os-input" type="number" min="0" value={v.maxPerDay} onChange={e => setF({ ...v, maxPerDay: e.target.value })} /></Field></div></section>;
}

/* ------------------------------------------------------------------ Materials */
export function Materials({ notify }) {
  const [list, reload] = useData('/admin/materials'), [f, setF] = useState(null), [adj, setAdj] = useState(null), [q, setQ] = useState('');
  if (!list) return <div className="os-loading" />;
  const run = async (fn, ok) => { try { await fn(); notify(ok); setF(null); setAdj(null); reload(); } catch (e) { notify(err(e.message), 'err'); } };
  const shown = list.filter(m => !q || m.name.includes(q)), value = list.reduce((a, m) => a + m.onHand * m.cost, 0);
  return (
    <>
      <div className="os-head"><div><h1>{w('الخامات', 'Materials')}</h1><p className="os-muted">{w('ورد وستان ولولي ولفّ. بتتسحب لوحدها لما تبدأي شغل في أوردر، حسب مكونات كل بوكيه.', 'Flowers, satin, pearls and wraps. They are taken by themselves when work starts, by the recipe of each bouquet.')}</p></div><div className="os-head-actions"><a className="os-btn os-btn-ghost" href="#/os/purchasing">{w('المشتريات', 'Purchasing')}</a><button className="os-btn" onClick={() => setF({ name: '', unit: 'قطعة', cost: '', qty: '', min: '' })}><Plus size={16} /> {w('خامة جديدة', 'New material')}</button></div></div>
      {!list.length ? <section className="os-card"><Empty>{w('ضيفي خاماتك هنا مرة واحدة، وبعدها افتحي أي بوكيه من «المنتجات» واكتبي بياخد إيه. ساعتها السيستم يقولك تكلفة كل بوكيه وربحه.', 'Add your materials once, then open a bouquet in Products and write what it takes. The system then shows its cost and profit.')}</Empty></section> : <>
        <div className="os-stats"><Stat label={w('خامات', 'Materials')} value={list.length} /><Stat label={w('قيمتها بالتكلفة', 'Value at cost')} value={money(value)} /><Stat label={w('محتاجة شرا', 'To buy')} value={list.filter(m => m.onHand <= m.min || m.onHand < m.needed).length} /></div>
        <div className="os-filters"><input className="os-input" placeholder={w('دوري على خامة', 'Find a material')} value={q} onChange={e => setQ(e.target.value)} /></div>
        <section className="os-card os-flush os-scroll"><table className="os-table"><thead><tr><th>{w('الخامة', 'Material')}</th><th className="r">{w('موجود', 'On hand')}</th><th className="r">{w('الأوردرات محتاجة', 'Orders need')}</th><th className="r">{w('أقل كمية', 'Minimum')}</th><th className="r">{w('تكلفة الوحدة', 'Unit cost')}</th><th className="r">{w('في كام بوكيه', 'Used in')}</th><th /></tr></thead><tbody>{shown.map(m => <tr key={m.sku}><td><b>{m.name}</b></td><td className={`r ${m.onHand <= m.min || m.onHand < m.needed ? 'os-red-t' : ''}`}>{m.onHand} {m.unit}</td><td className="r">{m.needed || '—'}</td><td className="r">{m.min || '—'}</td><td className="r">{money(m.cost)}</td><td className="r">{m.usedBy || '—'}</td><td className="r nowrap"><button className="os-link" onClick={() => setAdj({ ...m, qty: '', reason: w('جرد', 'Count') })}>{w('عدّلي الكمية', 'Adjust')}</button> <button className="os-link" onClick={() => setF({ ...m, edit: true })}>{w('تعديل', 'Edit')}</button></td></tr>)}</tbody></table></section></>}
      {f && <Modal title={f.edit ? f.name : w('خامة جديدة', 'New material')} onClose={() => setF(null)} actions={<><button className="os-btn" disabled={String(f.name).trim().length < 2} onClick={() => run(() => (f.edit ? api(`/admin/materials/${f.sku}`, { method: 'PUT', body: { name: f.name, unit: f.unit, min: f.min, ...(f.onHand === 0 ? { cost: f.cost } : {}) } }) : api('/admin/materials', { method: 'POST', body: f })), w('اتحفظت', 'Saved'))}>{w('احفظي', 'Save')}</button>{f.edit && f.onHand === 0 && <button className="os-btn os-btn-ghost danger" onClick={() => run(() => api(`/admin/materials/${f.sku}`, { method: 'PUT', body: { archive: true } }), w('اتشالت من القايمة', 'Removed'))}>{w('شيليها من القايمة', 'Remove')}</button>}</>}>
        <div className="os-grid2"><Field label={w('الاسم', 'Name')}><input className="os-input" autoFocus value={f.name} placeholder={w('زي: توليب أوف وايت', 'e.g. Ivory tulip')} onChange={e => setF({ ...f, name: e.target.value })} /></Field><Field label={w('الوحدة', 'Unit')}><input className="os-input" list="os-units" value={f.unit} onChange={e => setF({ ...f, unit: e.target.value })} /><datalist id="os-units">{['قطعة', 'متر', 'بكرة', 'باكت', 'فرع', 'شيت'].map(u => <option key={u} value={u} />)}</datalist></Field><Field label={w('تكلفة الوحدة', 'Unit cost')} hint={f.edit && f.onHand > 0 ? w('بتتحسب من المشتريات', 'comes from purchases') : ''}><input className="os-input" type="number" min="0" step="any" disabled={f.edit && f.onHand > 0} value={f.cost} onChange={e => setF({ ...f, cost: e.target.value })} /></Field>{!f.edit && <Field label={w('الموجود عندك دلوقتي', 'What you have now')}><input className="os-input" type="number" min="0" step="any" value={f.qty} onChange={e => setF({ ...f, qty: e.target.value })} /></Field>}<Field label={w('نبّهيني لما توصل', 'Warn me at')}><input className="os-input" type="number" min="0" step="any" value={f.min} onChange={e => setF({ ...f, min: e.target.value })} /></Field></div></Modal>}
      {adj && <Modal title={adj.name} onClose={() => setAdj(null)} actions={<button className="os-btn" disabled={adj.qty === '' || Number(adj.qty) === adj.onHand} onClick={() => run(() => api('/admin/stock/adjust', { method: 'POST', body: { sku: adj.sku, location: 'WH', qty: Math.round((Number(adj.qty) - adj.onHand) * 100) / 100, reason: adj.reason } }), w('الكمية اتعدلت', 'Updated'))}>{w('احفظي', 'Save')}</button>}><p className="os-muted">{w(`مسجل عندنا ${adj.onHand} ${adj.unit}.`, `The system has ${adj.onHand} ${adj.unit}.`)}</p><Field label={w('العدد الحقيقي', 'The real count')}><input className="os-input os-input-lg" autoFocus type="number" min="0" step="any" value={adj.qty} onChange={e => setAdj({ ...adj, qty: e.target.value })} /></Field><Field label={w('السبب', 'Reason')}><select className="os-input" value={adj.reason} onChange={e => setAdj({ ...adj, reason: e.target.value })}>{[w('جرد', 'Count'), w('تالف', 'Damaged'), w('ضاع', 'Lost'), w('استخدام تاني', 'Other use')].map(r => <option key={r}>{r}</option>)}</select></Field></Modal>}
    </>
  );
}

// What one bouquet takes, with its cost and profit. Sits inside the product drawer.
export function Recipe({ p, notify, reload }) {
  const [mats] = useData('/admin/materials'), [r, setR] = useState(null);
  useEffect(() => { setR(null); }, [p.sku]);
  if (!mats) return null;
  const cur = r || p.recipe || [], m = Object.fromEntries(mats.map(x => [x.sku, x])), cost = cur.reduce((a, x) => a + (Number(x.qty) || 0) * (m[x.sku]?.cost || 0), 0), free = mats.filter(x => !cur.some(c => c.sku === x.sku));
  const save = async () => { try { await api(`/admin/products/${p.sku}/recipe`, { method: 'PUT', body: { recipe: cur.map(x => ({ sku: x.sku, qty: Number(x.qty) })) } }); notify(w('المكونات اتحفظت', 'Recipe saved')); setR(null); reload(); } catch (e) { notify(e.message, 'err'); } };
  return <div className="os-block"><div className="os-row-between"><h4>{w('البوكيه بياخد إيه', 'What it takes')}</h4>{r && <button className="os-btn os-btn-sm" onClick={save}>{w('احفظي المكونات', 'Save')}</button>}</div>
    {!mats.length ? <p className="os-muted">{w('ضيفي خاماتك الأول من شاشة', 'Add your materials first in')} <a className="os-link" href="#/os/materials">{w('الخامات', 'Materials')}</a>.</p> : <>
      {cur.map((x, i) => <div key={x.sku} className="os-line"><div><b>{m[x.sku]?.name || x.name}</b><small>{money(m[x.sku]?.cost || 0)} / {m[x.sku]?.unit}</small></div><input className="os-input os-input-sm" type="number" min="0" step="any" aria-label={w('الكمية', 'Quantity')} value={x.qty} onChange={e => setR(cur.map((k, j) => (j === i ? { ...k, qty: e.target.value } : k)))} /><span>{money((Number(x.qty) || 0) * (m[x.sku]?.cost || 0))}</span><button className="os-ibtn" aria-label={w('شيلي', 'Remove')} onClick={() => setR(cur.filter((_, j) => j !== i))}><Trash2 size={15} /></button></div>)}
      {free.length > 0 && <select className="os-input os-mt" value="" onChange={e => e.target.value && setR([...cur, { sku: e.target.value, qty: 1 }])}><option value="">{w('+ ضيفي خامة', '+ Add a material')}</option>{free.map(x => <option key={x.sku} value={x.sku}>{x.name}</option>)}</select>}
      {cur.length > 0 && <div className="os-totals"><p><span>{w('تكلفة الخامات', 'Materials cost')}</span><span>{money(cost)}</span></p><p className="t"><span>{w('ربحك قبل الشغل والمصاريف', 'Margin before labour')}</span><b>{money(p.price - cost)}</b></p></div>}</>}
  </div>;
}
