// Double-entry accounting for Rana Gaber OS.
//
// Every money event writes one balanced journal entry when it happens:
// studio and online sales (tax invoices), returns (credit notes), stock
// received from suppliers (supplier bills), payments to suppliers, money
// received from clients and the courier, expenses, transfers between cash
// accounts, stock count differences, and manual entries. Entries are never
// edited: a mistake is fixed with a reversing entry. Reports (trial balance,
// profit and loss, balance sheet, VAT, statements) are read from the journal.
//
// Prices in the shop include 14% VAT by default; invoices show the net, the
// VAT and the total.

export const ACCOUNT_TYPES = { asset: 'Assets', liability: 'Liabilities', equity: 'Equity', income: 'Income', cogs: 'Cost of sales', expense: 'Expenses' };
const DEBIT_NORMAL = new Set(['asset', 'cogs', 'expense']);

export const DEFAULT_ACCOUNTS = [
  ['1101', 'Studio till', 'درج الكاش', 'asset', 'cash'],
  ['1110', 'Main safe', 'الخزنة الرئيسية', 'asset', 'cash'],
  ['1120', 'Bank account', 'الحساب البنكي', 'asset', 'cash'],
  ['1130', 'Card payments (Paymob and card machine)', 'مدفوعات الكارت (Paymob وماكينة الكارت)', 'asset', 'cash'],
  ['1140', 'InstaPay and wallets', 'إنستاباي والمحافظ', 'asset', 'cash'],
  ['1150', 'Cash with the courier', 'تحصيلات عند شركة الشحن', 'asset', 'receivable'],
  ['1200', 'Clients who owe us', 'العملاء (مدينون)', 'asset', 'receivable'],
  ['1300', 'Materials in store', 'مخزون الخامات', 'asset', ''],
  ['1350', 'Bouquets being made', 'بوكيهات تحت التنفيذ', 'asset', ''],
  ['1400', 'VAT paid on purchases', 'ضريبة القيمة المضافة على المشتريات', 'asset', 'vat'],
  ['1500', 'Studio fit-out and equipment', 'تجهيزات ومعدات المشغل', 'asset', ''],
  ['1510', 'Depreciation to date', 'مجمع الإهلاك', 'asset', ''],
  ['2100', 'Suppliers we owe', 'الموردين (دائنون)', 'liability', 'payable'],
  ['2200', 'VAT on sales', 'ضريبة القيمة المضافة على المبيعات', 'liability', 'vat'],
  ['2210', 'VAT due to the Tax Authority', 'ضريبة مستحقة لمصلحة الضرائب', 'liability', 'vat'],
  ['2300', 'Client prepayments', 'دفعات مقدمة من العملاء', 'liability', ''],
  ['2400', 'Expenses due', 'مصروفات مستحقة', 'liability', ''],
  ['3100', 'Owner capital', 'رأس المال', 'equity', ''],
  ['3200', 'Owner drawings', 'مسحوبات المالك', 'equity', ''],
  ['3300', 'Retained profit', 'أرباح مُرحّلة', 'equity', ''],
  ['4100', 'Studio sales', 'مبيعات المشغل', 'income', ''],
  ['4110', 'Online sales', 'مبيعات أونلاين', 'income', ''],
  ['4200', 'Delivery charged', 'إيراد التوصيل', 'income', ''],
  ['4300', 'Installation charged', 'إيراد التركيب', 'income', ''],
  ['4400', 'Deposits kept on cancelled orders', 'ديبوزيت أوردرات ملغية', 'income', ''],
  ['4900', 'Sales returns', 'مردودات المبيعات', 'income', ''],
  ['4910', 'Discounts given', 'خصومات ممنوحة', 'income', ''],
  ['5100', 'Cost of bouquets sold', 'تكلفة البوكيهات المباعة', 'cogs', ''],
  ['5200', 'Stock count differences', 'فروقات جرد المخزون', 'cogs', ''],
  ['5210', 'Waste and cancelled work', 'هالك وشغل ملغي', 'cogs', ''],
  ['6100', 'Rent', 'الإيجار', 'expense', ''],
  ['6110', 'Salaries', 'المرتبات', 'expense', ''],
  ['6120', 'Electricity, water and internet', 'كهرباء ومياه وإنترنت', 'expense', ''],
  ['6130', 'Marketing and ads', 'تسويق وإعلانات', 'expense', ''],
  ['6140', 'Courier and delivery costs', 'مصاريف الشحن والتوصيل', 'expense', ''],
  ['6150', 'Payment fees', 'عمولات الدفع', 'expense', ''],
  ['6160', 'Maintenance', 'صيانة', 'expense', ''],
  ['6170', 'Office and studio supplies', 'أدوات ومستلزمات', 'expense', ''],
  ['6180', 'Bank charges', 'مصاريف بنكية', 'expense', ''],
  ['6190', 'Other expenses', 'مصروفات أخرى', 'expense', ''],
].map(([code, name, nameAr, type, role]) => ({ code, name, nameAr, type, role, system: true, active: true }));

const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
const today = () => new Date().toISOString();

// Collections and settings the accounting needs; the opening stock value is booked once.
export function ensureAccounting(db) {
  let changed = false;
  for (const k of ['accounts', 'journal', 'invoices', 'bills', 'money']) if (!Array.isArray(db[k])) { db[k] = []; changed = true; }
  if (!db.accounts.length) { db.accounts.push(...DEFAULT_ACCOUNTS.map(a => ({ ...a }))); changed = true; }
  db.settings.tax ||= { rate: 0, inclusive: true, registrationNo: '', legalName: 'Rana Gaber', commercialRegister: '', address: '', invoiceNote: 'Thank you for choosing Rana Gaber.', invoiceNoteAr: 'شكرًا لاختيارك رانا جابر، بتاعت الورد.' };
  db.settings.accounting ||= { startDate: today(), lockDate: '' };
  db.meta.seq ||= {};
  if (!db.meta.openingStockBooked) {
    const cost = new Map(db.variants.map(v => [v.sku, Number(v.cost) || 0]));
    const value = r2(db.stock.reduce((a, s) => a + Math.max(0, s.onHand) * (cost.get(s.sku) || 0), 0));
    if (value > 0) post(db, { date: db.settings.accounting.startDate, type: 'opening', ref: 'OPENING', memo: 'Opening stock value', lines: [{ a: '1300', d: value }, { a: '3100', c: value }] }, { system: true });
    db.meta.openingStockBooked = true; changed = true;
  }
  return changed;
}

export function costOf(db, sku) {
  const v = db.variants.find(x => x.sku === sku);
  return Number(v?.cost) || 0;
}

// Next number in a yearly series: INV-2026-00001.
export function nextNo(db, prefix, date = today()) {
  const y = String(date).slice(0, 4);
  const key = `${prefix}-${y}`;
  db.meta.seq[key] = (db.meta.seq[key] || 0) + 1;
  return `${prefix}-${y}-${String(db.meta.seq[key]).padStart(5, '0')}`;
}

export function account(db, code) { return db.accounts.find(a => a.code === code); }

// Writes one balanced journal entry. Lines: { a: account code, d: debit, c: credit, p: party id, n: line note }.
export function post(db, { date = today(), type, ref, memo, lines, by = 'system' }, { system = false } = {}) {
  const clean = lines.map(l => ({ a: String(l.a), d: r2(l.d), c: r2(l.c), ...(l.p ? { p: l.p } : {}), ...(l.n ? { n: l.n } : {}) })).filter(l => l.d || l.c);
  for (const l of clean) {
    if (!account(db, l.a)) throw new AccountingError(`Account ${l.a} does not exist.`);
    if (l.d < 0 || l.c < 0) throw new AccountingError('Amounts must be positive.');
  }
  const d = r2(clean.reduce((s, l) => s + l.d, 0)), c = r2(clean.reduce((s, l) => s + l.c, 0));
  if (Math.abs(d - c) > 0.009) throw new AccountingError(`The entry does not balance: debit ${d}, credit ${c}.`);
  if (!clean.length) return null;
  const lock = db.settings.accounting?.lockDate;
  if (!system && lock && String(date).slice(0, 10) <= lock) throw new AccountingError(`The books are closed up to ${lock}. Use a later date.`);
  const je = { id: nextNo(db, 'JE', date), date, type, ref, memo, by, at: today(), lines: clean, total: d };
  db.journal.push(je);
  return je;
}
export class AccountingError extends Error {}

/* ---------------------------------------------------------------- tax */
export function splitVat(db, gross) {
  const t = db.settings.tax || {};
  const rate = (Number(t.rate) || 0) / 100;
  if (!rate) return { net: r2(gross), vat: 0 };
  if (t.inclusive !== false) { const net = r2(gross / (1 + rate)); return { net, vat: r2(gross - net) }; }
  return { net: r2(gross), vat: r2(gross * rate) };
}

/* ---------------------------------------------------------------- sales */
// Where the money from a sale sits until it reaches the bank.
export function saleAccount(o) {
  if (o.channel === 'boutique') return { cash: '1101', card: '1130', instapay: '1140', credit: '1200' }[o.payment] || '1101';
  if (o.payment === 'card') return o.paymentStatus === 'paid' ? '2300' : '1200';
  if (o.payment === 'instapay') return '1140';
  if (o.payment === 'cod' && o.fulfilment === 'delivery') return '1150';
  return '1101';
}

// Tax invoice for an order the moment it is sold (studio) or completed (online).
export function invoiceOrder(db, o, by = 'system', buyer = {}) {
  if (o.invoiceId) return db.invoices.find(i => i.id === o.invoiceId);
  const wip = o.lines.some(l => l.mto);
  // A sale made without internet is dated when it happened.
  const date = o.offlineId || o.demo ? o.createdAt : today();
  const lines = [];
  for (const l of o.lines) {
    const gross = r2(l.price * l.qty);
    lines.push({ kind: 'item', sku: l.sku, name: l.name, desc: [l.color === 'Standard' ? '' : l.color, l.size !== 'OS' ? l.size : '', l.pack ? `${l.qty / l.pack} × ${l.packName || 'Carton'} (${l.pack})` : ''].filter(Boolean).join(' · '), qty: l.qty, unit: r2(l.price), gross, ...splitVat(db, gross), cost: wip ? 0 : r2(costOf(db, l.sku) * l.qty), ...(l.warranty ? { warranty: l.warranty } : {}) });
  }
  if (o.installation > 0) lines.push({ kind: 'install', name: 'Installation', nameAr: 'تركيب', qty: 1, unit: o.installation, gross: r2(o.installation), ...splitVat(db, o.installation), cost: 0 });
  if (o.shipping > 0) lines.push({ kind: 'delivery', name: 'Delivery', nameAr: 'توصيل', qty: 1, unit: o.shipping, gross: r2(o.shipping), ...splitVat(db, o.shipping), cost: 0 });
  if (o.discount > 0) { const s = splitVat(db, o.discount); lines.push({ kind: 'discount', name: `Discount${o.promo ? ` (${o.promo})` : ''}`, nameAr: 'خصم', qty: 1, unit: -o.discount, gross: -r2(o.discount), net: -s.net, vat: -s.vat, cost: 0 }); }
  const net = r2(lines.reduce((a, l) => a + l.net, 0)), vat = r2(lines.reduce((a, l) => a + l.vat, 0)), gross = r2(net + vat);
  if (wip && o.materialsCost && lines[0]) lines[0].cost = r2(o.materialsCost);
  const pays = o.channel === 'boutique' && Array.isArray(o.pays) ? o.pays : null;
  // A booking: what was paid before is released from prepayments; the rest is with the courier.
  const early = o.booking ? r2((o.payments || []).reduce((a, p) => a + p.amount, 0)) : 0, rest = o.booking ? r2(o.total - early) : 0;
  const acct = pays ? (pays.length && !(o.due > 0) ? pays[0].gl : pays.length ? pays[0].gl : o.due > 0 ? '1200' : '1101') : o.booking ? (rest > 0 ? '1150' : o.payments.at(-1)?.gl || '1101') : saleAccount(o);
  const inv = {
    id: nextNo(db, 'INV', date), date, orderId: o.id, channel: o.channel, status: 'issued',
    customer: { id: o.customerId || '', name: buyer.name || o.customer, phone: o.phone || '', address: [o.area, o.address].filter(Boolean).join(', '), taxNo: buyer.taxNo || o.buyerTaxNo || '' },
    lines, net, vat, gross, payment: o.payment, ...(o.booking ? { payments: (o.payments || []).map(({ method, amount, name, at, ref }) => ({ method, amount, name, at, ...(ref ? { ref } : {}) })), due: rest, eventDate: o.eventDate } : {}), ...(pays ? { payments: pays.map(({ method, amount, name, payer, ref }) => ({ method, amount, name, ...(payer ? { payer } : {}), ...(ref ? { ref } : {}) })), due: o.due || 0, ...(o.installments ? { installments: o.installments } : {}) } : {}), account: acct, rate: Number(db.settings.tax?.rate) || 0, inclusive: db.settings.tax?.inclusive !== false, by,
  };
  const sales = o.channel === 'online' ? '4110' : '4100';
  const credit = {};
  const add = (a, v) => { credit[a] = r2((credit[a] || 0) + v); };
  for (const l of lines) {
    if (l.kind === 'item') add(sales, l.net);
    else if (l.kind === 'install') add('4300', l.net);
    else if (l.kind === 'delivery') add('4200', l.net);
  }
  const discNet = -r2(lines.filter(l => l.kind === 'discount').reduce((a, l) => a + l.net, 0));
  const cost = r2(lines.reduce((a, l) => a + (l.cost || 0), 0));
  // Each payment goes to its own account and the unpaid part to the client; any difference (VAT added on top) joins the last line.
  const money = pays ? [...pays.map(p => ({ a: p.gl, d: p.amount })), ...(o.due > 0 ? [{ a: '1200', d: o.due, p: o.customerId || o.id }] : [])] : o.booking ? [...(early > 0 ? [{ a: '2300', d: early, p: o.customerId || o.id }] : []), ...(rest > 0 ? [{ a: '1150', d: rest, p: 'courier' }] : [])] : [];
  if (money.length) money[money.length - 1].d = r2(gross - money.slice(0, -1).reduce((a, l) => a + l.d, 0));
  const jl = money.length ? money : [{ a: acct, d: gross, p: acct === '1200' || acct === '2300' ? (o.customerId || o.id) : acct === '1150' ? 'courier' : undefined }];
  if (discNet) jl.push({ a: '4910', d: discNet });
  for (const [a, v] of Object.entries(credit)) jl.push({ a, c: v });
  jl.push({ a: '2200', c: vat });
  // Rounding: anything left goes to the sales line.
  const diff = r2(jl.reduce((s, l) => s + (l.d || 0) - (l.c || 0), 0));
  if (diff) { const sl = jl.find(l => l.a === sales && l.c !== undefined) || jl.find(l => l.c !== undefined); sl.c = r2(sl.c + diff); }
  if (cost) jl.push({ a: '5100', d: cost }, { a: wip ? '1350' : '1300', c: cost });
  const je = post(db, { date, type: 'invoice', ref: inv.id, memo: `Sale ${o.id} · ${inv.customer.name}`, lines: jl, by }, { system: true });
  inv.journalId = je?.id;
  db.invoices.push(inv);
  o.invoiceId = inv.id;
  return inv;
}

// Credit note when items are refunded: reverses the sale for those items and, if they go back on the shelf, their cost.
export function creditNote(db, o, skus, { refundAccount, restock = true, by = 'system', reason = '', part = null, date = today() } = {}) {
  const inv = o.invoiceId && db.invoices.find(i => i.id === o.invoiceId);
  // part: [{ i, qty }] when only some pieces of some lines come back.
  const picked = part ? part.map(x => ({ ...o.lines[x.i], qty: x.qty, sold: o.lines[x.i].qty, i: x.i })) : o.lines.filter(l => !skus?.length || skus.includes(l.sku));
  const itemsGross = o.lines.reduce((a, l) => a + l.price * l.qty, 0) || 1;
  const share = picked.reduce((a, l) => a + l.price * l.qty, 0) / itemsGross;
  const lines = picked.map(l => { const gross = r2(l.price * l.qty); return { kind: 'item', sku: l.sku, name: l.name, desc: [l.color, l.size !== 'OS' ? l.size : ''].filter(Boolean).join(' · '), qty: l.qty, unit: l.price, gross, ...splitVat(db, gross), cost: r2(((x => (x ? (x.cost * l.qty) / (x.qty || 1) : costOf(db, l.sku) * l.qty))(inv?.lines.find(x => x.kind === 'item' && x.sku === l.sku)))) }; });
  const whole = part ? false : !skus?.length || picked.length === o.lines.length;
  if (whole && o.installation > 0) lines.push({ kind: 'install', name: 'Installation', nameAr: 'تركيب', qty: 1, unit: o.installation, gross: r2(o.installation), ...splitVat(db, o.installation), cost: 0 });
  if (o.discount > 0) { const dg = r2(o.discount * (whole ? 1 : share)); const s = splitVat(db, dg); lines.push({ kind: 'discount', name: 'Discount', nameAr: 'خصم', qty: 1, unit: -dg, gross: -dg, net: -s.net, vat: -s.vat, cost: 0 }); }
  const net = r2(lines.reduce((a, l) => a + l.net, 0)), vat = r2(lines.reduce((a, l) => a + l.vat, 0)), gross = r2(net + vat);
  const acct = refundAccount || (inv ? (inv.account === '2300' ? '1130' : inv.account) : saleAccount(o));
  const cn = { id: nextNo(db, 'CN', date), date, kind: 'credit', orderId: o.id, invoiceId: inv?.id || '', status: 'issued', reason, customer: inv?.customer || { id: o.customerId || '', name: o.customer, phone: o.phone || '' }, lines, net, vat, gross, account: acct, rate: Number(db.settings.tax?.rate) || 0, inclusive: db.settings.tax?.inclusive !== false, by, restock };
  const jl = [{ a: '4900', d: r2(lines.filter(l => l.kind === 'item' || l.kind === 'install').reduce((a, l) => a + l.net, 0)) }];
  const dNet = -r2(lines.filter(l => l.kind === 'discount').reduce((a, l) => a + l.net, 0));
  if (dNet) jl.push({ a: '4910', c: dNet });
  jl.push({ a: '2200', d: vat }, { a: acct, c: gross, p: acct === '1200' ? (o.customerId || o.id) : acct === '1150' ? 'courier' : undefined });
  const diff = r2(jl.reduce((s, l) => s + (l.d || 0) - (l.c || 0), 0));
  if (diff) jl[0].d = r2(jl[0].d - diff);
  const cost = r2(lines.reduce((a, l) => a + (l.cost || 0), 0));
  if (restock && cost) jl.push({ a: '1300', d: cost }, { a: '5100', c: cost });
  const je = post(db, { date, type: 'credit_note', ref: cn.id, memo: `Refund ${o.id} · ${cn.customer.name}`, lines: jl, by }, { system: true });
  cn.journalId = je?.id;
  db.invoices.push(cn);
  return cn;
}

// A card payment taken online before the order is delivered is held as a client prepayment.
export function cardPaid(db, o, by = 'Paymob') {
  if (o.prepaymentId) return;
  const amount = o.depositDue;
  const je = post(db, { type: 'prepayment', ref: o.id, memo: `Card deposit for ${o.id}`, lines: [{ a: '1130', d: amount }, { a: '2300', c: amount, p: o.customerId || o.id }], by }, { system: true });
  o.prepaymentId = je?.id;
  (o.payments ||= []).push({ id: `P${o.payments.length + 1}`, at: today(), kind: 'deposit', amount, method: 'card', account: 'card', name: 'Paymob', gl: '1130', by, journalId: je?.id });
  if (o.status === 'new') { o.status = 'confirmed'; o.history.push({ at: today(), status: 'confirmed', by }); }
}
export function cardRefunded(db, o, by = 'Paymob') {
  if (!o.prepaymentId || o.invoiceId || o.prepaymentRefundId || o.depositOutcome) return;
  const p = o.payments.find(x => x.journalId === o.prepaymentId), amount = p?.amount || 0;
  const je = post(db, { type: 'prepayment_refund', ref: o.id, memo: `Card refund for ${o.id}`, lines: [{ a: '2300', d: amount, p: o.customerId || o.id }, { a: '1130', c: amount }], by }, { system: true });
  o.prepaymentRefundId = je?.id;
  o.payments = o.payments.filter(x => x !== p);
}

/* ---------------------------------------------------------------- purchases */
export function billFromPO(db, po, by = 'system') {
  if (po.billId) return db.bills.find(b => b.id === po.billId);
  const sup = db.suppliers.find(s => s.id === po.supplierId) || {};
  const date = today();
  const lines = po.lines.map(l => { const net = r2(l.qty * (Number(l.cost) || 0)); return { sku: l.sku, name: db.products.find(p => p.sku === db.variants.find(v => v.sku === l.sku)?.productSku)?.name || l.sku, qty: l.qty, unit: Number(l.cost) || 0, net, vat: sup.vat === false ? 0 : r2(net * (Number(db.settings.tax?.rate) || 0) / 100), account: '1300' }; });
  return addBill(db, { supplierId: po.supplierId, poId: po.id, supplierRef: po.supplierRef || '', date, lines, by });
}

export function addBill(db, { supplierId, poId = '', supplierRef = '', date = today(), dueDays, lines, by = 'system', memo = '' }) {
  const sup = db.suppliers.find(s => s.id === supplierId);
  if (!sup) throw new AccountingError('Choose a supplier.');
  if (!lines?.length) throw new AccountingError('Add at least one line.');
  const net = r2(lines.reduce((a, l) => a + l.net, 0)), vat = r2(lines.reduce((a, l) => a + (l.vat || 0), 0)), total = r2(net + vat);
  const days = Number(dueDays ?? sup.payDays ?? 0) || 0;
  const bill = { id: nextNo(db, 'BILL', date), date, due: new Date(new Date(date).getTime() + days * 864e5).toISOString(), supplierId, supplierName: sup.name, poId, supplierRef, memo, lines, net, vat, total, by, status: 'open' };
  const byAcct = {};
  for (const l of lines) byAcct[l.account || '1300'] = r2((byAcct[l.account || '1300'] || 0) + l.net);
  const jl = Object.entries(byAcct).map(([a, v]) => ({ a, d: v }));
  if (vat) jl.push({ a: '1400', d: vat });
  jl.push({ a: '2100', c: total, p: supplierId });
  const je = post(db, { date, type: 'bill', ref: bill.id, memo: `${sup.name}${poId ? ` · ${poId}` : ''}${supplierRef ? ` · their ref ${supplierRef}` : ''}`, lines: jl, by }, { system: !!poId });
  bill.journalId = je?.id;
  db.bills.push(bill);
  return bill;
}

/* ---------------------------------------------------------------- money */
const CASH_ROLES = new Set(['cash']);
export function cashAccounts(db) { return db.accounts.filter(a => a.active !== false && CASH_ROLES.has(a.role)); }

// Payments, receipts, expenses and transfers, each with its own number.
export function moneyDoc(db, kind, b, by = 'system') {
  const date = b.date ? new Date(b.date).toISOString() : today();
  const amount = r2(b.amount);
  if (!(amount > 0)) throw new AccountingError('Enter an amount above zero.');
  const isCash = code => account(db, code)?.role === 'cash';
  let jl, memo, prefix, party = '';
  if (kind === 'supplier_payment') {
    const sup = db.suppliers.find(s => s.id === b.supplierId);
    if (!sup) throw new AccountingError('Choose a supplier.');
    if (!isCash(b.account)) throw new AccountingError('Choose the account the money is paid from.');
    prefix = 'PAY'; party = sup.id; memo = `Payment to ${sup.name}`;
    jl = [{ a: '2100', d: amount, p: sup.id }, { a: b.account, c: amount }];
  } else if (kind === 'client_receipt') {
    if (!isCash(b.account)) throw new AccountingError('Choose the account the money went into.');
    const fee = r2(b.fee);
    const from = b.from === 'courier' ? 'courier' : b.customerId;
    if (!from) throw new AccountingError('Choose who paid.');
    const c = db.customers.find(x => x.id === from);
    prefix = 'RCPT'; party = from; memo = from === 'courier' ? 'Cash collected by the courier' : `Payment from ${c?.name || from}`;
    jl = [{ a: b.account, d: r2(amount - fee) }];
    if (fee) jl.push({ a: '6140', d: fee });
    jl.push({ a: from === 'courier' ? '1150' : '1200', c: amount, p: from });
  } else if (kind === 'expense') {
    const exp = account(db, b.expenseAccount);
    if (!exp || !['expense', 'asset', 'cogs'].includes(exp.type)) throw new AccountingError('Choose what the expense is for.');
    const vat = r2(b.vat);
    if (vat < 0 || vat >= amount) throw new AccountingError('VAT must be less than the total.');
    prefix = 'EXP'; memo = `${exp.name}${b.payee ? ` · ${b.payee}` : ''}`;
    jl = [{ a: exp.code, d: r2(amount - vat) }];
    if (vat) jl.push({ a: '1400', d: vat });
    if (b.supplierId) {
      // Not paid yet: it becomes a supplier bill, paid later from the supplier's page.
      return addBill(db, { supplierId: b.supplierId, supplierRef: b.reference || '', date, memo: b.note || exp.name, lines: [{ name: exp.name, qty: 1, unit: r2(amount - vat), net: r2(amount - vat), vat, account: exp.code }], by });
    }
    if (!isCash(b.account)) throw new AccountingError('Choose the account the money is paid from.');
    jl.push({ a: b.account, c: amount });
  } else if (kind === 'transfer') {
    if (!isCash(b.from) || !isCash(b.to) || b.from === b.to) throw new AccountingError('Choose two different cash or bank accounts.');
    prefix = 'TRF'; memo = `Transfer ${account(db, b.from).name} → ${account(db, b.to).name}`;
    jl = [{ a: b.to, d: amount }, { a: b.from, c: amount }];
  } else if (kind === 'owner') {
    if (!isCash(b.account)) throw new AccountingError('Choose the cash or bank account.');
    prefix = 'OWN';
    const inMoney = b.direction !== 'out';
    memo = inMoney ? 'Money put in by the owner' : 'Money taken out by the owner';
    jl = inMoney ? [{ a: b.account, d: amount }, { a: '3100', c: amount }] : [{ a: '3200', d: amount }, { a: b.account, c: amount }];
  } else throw new AccountingError('Unknown kind of payment.');
  const no = nextNo(db, prefix, date);
  const je = post(db, { date, type: kind, ref: no, memo: b.note ? `${memo} · ${b.note}` : memo, lines: jl, by });
  const doc = { id: no, kind, date, amount, party, account: b.account || b.from || '', to: b.to || '', expenseAccount: b.expenseAccount || '', vat: r2(b.vat) || 0, fee: r2(b.fee) || 0, payee: b.payee || '', note: b.note || '', reference: b.reference || '', billId: b.billId || '', by, at: today(), status: 'posted', journalId: je.id };
  db.money.push(doc);
  if (kind === 'supplier_payment') settleBills(db, party);
  return doc;
}

// Marks a supplier's bills paid, oldest first, from what was paid in total.
export function settleBills(db, supplierId) {
  const bills = db.bills.filter(b => b.supplierId === supplierId && b.status !== 'void').sort((a, b) => a.date.localeCompare(b.date));
  let paid = r2(db.money.filter(m => m.kind === 'supplier_payment' && m.party === supplierId && m.status !== 'void').reduce((a, m) => a + m.amount, 0)
    + (Number(db.suppliers.find(s => s.id === supplierId)?.openingPaid) || 0));
  for (const b of bills) { const take = Math.min(paid, b.total); b.paid = r2(take); paid = r2(paid - take); b.status = b.paid >= b.total - 0.009 ? 'paid' : b.paid > 0 ? 'part_paid' : 'open'; }
}

export function manualJournal(db, b, by) {
  const lines = (b.lines || []).map(l => ({ a: l.a, d: r2(l.d), c: r2(l.c), p: l.p || undefined, n: l.n || undefined })).filter(l => l.d || l.c);
  if (lines.length < 2) throw new AccountingError('An entry needs at least two lines.');
  if (lines.some(l => l.d && l.c)) throw new AccountingError('Each line is either a debit or a credit.');
  const date = b.date ? new Date(b.date).toISOString() : today();
  return post(db, { date, type: b.opening ? 'opening' : 'manual', ref: b.reference || 'Manual', memo: b.memo || 'Manual entry', lines, by });
}

// A posted entry is never changed: this writes the opposite entry today.
export function reverse(db, je, by, reason = '') {
  if (je.reversedBy) throw new AccountingError('This entry was already reversed.');
  if (je.type === 'reversal') throw new AccountingError('A reversal cannot be reversed; post a new entry instead.');
  if (['invoice', 'credit_note'].includes(je.type)) throw new AccountingError('Invoices are corrected with a credit note (Returns), not reversed.');
  const r = post(db, { type: 'reversal', ref: je.id, memo: `Reversal of ${je.id}${reason ? ` · ${reason}` : ''}`, lines: je.lines.map(l => ({ a: l.a, d: l.c, c: l.d, p: l.p })), by });
  je.reversedBy = r.id;
  const doc = db.money.find(m => m.journalId === je.id);
  if (doc) { doc.status = 'void'; if (doc.kind === 'supplier_payment') settleBills(db, doc.party); }
  const bill = db.bills.find(x => x.journalId === je.id);
  if (bill) { bill.status = 'void'; settleBills(db, bill.supplierId); }
  return r;
}

// Stock count and adjustment differences at cost.
export function stockDifference(db, sku, qty, why, by) {
  const value = r2(costOf(db, sku) * qty);
  if (!value) return null;
  return post(db, { type: 'stock', ref: sku, memo: `Stock ${qty > 0 ? 'found' : 'missing'}: ${sku} ${qty > 0 ? '+' : ''}${qty} (${why})`, lines: value > 0 ? [{ a: '1300', d: value }, { a: '5200', c: value }] : [{ a: '5200', d: -value }, { a: '1300', c: -value }], by }, { system: true });
}

// Rounding left when an item's average cost is rounded to piastres.
export function stockRevalue(db, amount, memo, by = 'system') {
  const v = r2(amount);
  if (!v) return null;
  return post(db, { type: 'stock', ref: 'COST', memo, lines: v > 0 ? [{ a: '1300', d: v }, { a: '5200', c: v }] : [{ a: '5200', d: -v }, { a: '1300', c: -v }], by }, { system: true });
}

/* ---------------------------------------------------------------- reports */
const inRange = (d, from, to) => (!from || d.slice(0, 10) >= from) && (!to || d.slice(0, 10) <= to);
const sign = a => (DEBIT_NORMAL.has(a.type) ? 1 : -1);

export function balances(db, { from, to } = {}) {
  const m = new Map(db.accounts.map(a => [a.code, { d: 0, c: 0 }]));
  for (const je of db.journal) {
    if (!inRange(je.date, from, to)) continue;
    for (const l of je.lines) { const x = m.get(l.a) || m.set(l.a, { d: 0, c: 0 }).get(l.a); x.d += l.d; x.c += l.c; }
  }
  return m;
}

export function trialBalance(db, { from, to } = {}) {
  const m = balances(db, { from, to });
  const rows = db.accounts.map(a => { const x = m.get(a.code) || { d: 0, c: 0 }; const bal = r2(x.d - x.c); return { code: a.code, name: a.name, nameAr: a.nameAr, type: a.type, debit: r2(x.d), credit: r2(x.c), balanceDebit: bal > 0 ? bal : 0, balanceCredit: bal < 0 ? -bal : 0 }; }).filter(r => r.debit || r.credit);
  const t = k => r2(rows.reduce((a, r) => a + r[k], 0));
  return { rows, totals: { debit: t('debit'), credit: t('credit'), balanceDebit: t('balanceDebit'), balanceCredit: t('balanceCredit') } };
}

export function profitAndLoss(db, { from, to } = {}) {
  const m = balances(db, { from, to });
  const line = a => { const x = m.get(a.code) || { d: 0, c: 0 }; return { code: a.code, name: a.name, nameAr: a.nameAr, amount: r2((x.c - x.d) * (a.type === 'income' ? 1 : -1)) }; };
  const group = type => db.accounts.filter(a => a.type === type).map(line).filter(l => l.amount);
  const income = group('income'), cogs = group('cogs'), expenses = group('expense');
  const sum = l => r2(l.reduce((a, x) => a + x.amount, 0));
  const revenue = sum(income), cost = sum(cogs), gross = r2(revenue - cost), opex = sum(expenses), net = r2(gross - opex);
  return { from, to, income, cogs, expenses, revenue, cost, gross, grossMargin: revenue ? Math.round((gross / revenue) * 1000) / 10 : 0, opex, net };
}

export function balanceSheet(db, { to } = {}) {
  const m = balances(db, { to });
  const val = a => { const x = m.get(a.code) || { d: 0, c: 0 }; return r2((x.d - x.c) * sign(a)); };
  const group = type => db.accounts.filter(a => a.type === type).map(a => ({ code: a.code, name: a.name, nameAr: a.nameAr, amount: val(a) })).filter(l => l.amount);
  const assets = group('asset'), liabilities = group('liability'), equity = group('equity');
  const pl = profitAndLoss(db, { to });
  equity.push({ code: 'P&L', name: 'Profit to date', nameAr: 'الربح حتى تاريخه', amount: pl.net });
  const sum = l => r2(l.reduce((a, x) => a + x.amount, 0));
  const tA = sum(assets), tL = sum(liabilities), tE = sum(equity);
  return { to, assets, liabilities, equity, totalAssets: tA, totalLiabilities: tL, totalEquity: tE, balanced: Math.abs(tA - (tL + tE)) < 0.01 };
}

export function ledger(db, code, { from, to, party } = {}) {
  const a = account(db, code);
  if (!a) throw new AccountingError('No such account.');
  let opening = 0; const rows = [];
  for (const je of [...db.journal].sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id))) {
    for (const l of je.lines) {
      if (l.a !== code || (party && l.p !== party)) continue;
      const v = (l.d - l.c) * sign(a);
      if (from && je.date.slice(0, 10) < from) { opening += v; continue; }
      if (to && je.date.slice(0, 10) > to) continue;
      rows.push({ date: je.date, entry: je.id, type: je.type, ref: je.ref, memo: l.n || je.memo, party: l.p || '', debit: l.d, credit: l.c });
    }
  }
  let bal = r2(opening);
  for (const r of rows) { bal = r2(bal + (r.debit - r.credit) * sign(a)); r.balance = bal; }
  return { account: a, opening: r2(opening), rows, closing: bal };
}

export function vatReport(db, { from, to } = {}) {
  const m = balances(db, { from, to });
  const g = c => m.get(c) || { d: 0, c: 0 };
  const output = r2(g('2200').c - g('2200').d), input = r2(g('1400').d - g('1400').c);
  const docs = db.invoices.filter(i => inRange(i.date, from, to));
  const bills = db.bills.filter(b => b.status !== 'void' && inRange(b.date, from, to));
  const exp = db.money.filter(x => x.kind === 'expense' && x.vat && x.status !== 'void' && inRange(x.date, from, to));
  return {
    from, to, output, input, due: r2(output - input),
    sales: { count: docs.filter(d => d.kind !== 'credit').length, net: r2(docs.filter(d => d.kind !== 'credit').reduce((a, d) => a + d.net, 0)), vat: r2(docs.filter(d => d.kind !== 'credit').reduce((a, d) => a + d.vat, 0)) },
    returns: { count: docs.filter(d => d.kind === 'credit').length, net: r2(docs.filter(d => d.kind === 'credit').reduce((a, d) => a + d.net, 0)), vat: r2(docs.filter(d => d.kind === 'credit').reduce((a, d) => a + d.vat, 0)) },
    purchases: { count: bills.length + exp.length, net: r2(bills.reduce((a, b) => a + b.net, 0) + exp.reduce((a, x) => a + x.amount - x.vat, 0)), vat: r2(bills.reduce((a, b) => a + b.vat, 0) + exp.reduce((a, x) => a + x.vat, 0)) },
  };
}

// What each client or supplier owes, split by age.
export function aging(db, kind, asOf = today()) {
  const code = kind === 'suppliers' ? '2100' : '1200';
  const parties = new Map();
  for (const je of db.journal) for (const l of je.lines) {
    if (l.a !== code || !l.p) continue;
    const e = parties.get(l.p) || parties.set(l.p, { party: l.p, items: [] }).get(l.p);
    e.items.push({ date: je.date, v: kind === 'suppliers' ? l.c - l.d : l.d - l.c });
  }
  const now = new Date(asOf).getTime();
  const rows = [];
  for (const e of parties.values()) {
    // Payments settle the oldest amounts first.
    const plus = e.items.filter(i => i.v > 0).sort((a, b) => a.date.localeCompare(b.date)).map(i => ({ ...i }));
    let minus = -e.items.filter(i => i.v < 0).reduce((a, i) => a + i.v, 0);
    for (const p of plus) { const t = Math.min(p.v, minus); p.v -= t; minus -= t; }
    const b = { current: 0, d30: 0, d60: 0, d90: 0 };
    for (const p of plus) { if (p.v <= 0.009) continue; const age = (now - new Date(p.date).getTime()) / 864e5; b[age <= 30 ? 'current' : age <= 60 ? 'd30' : age <= 90 ? 'd60' : 'd90'] += p.v; }
    const total = r2(b.current + b.d30 + b.d60 + b.d90 - minus);
    if (Math.abs(total) < 0.01) continue;
    const name = kind === 'suppliers' ? db.suppliers.find(s => s.id === e.party)?.name : e.party === 'courier' ? 'Courier' : db.customers.find(c => c.id === e.party)?.name;
    rows.push({ party: e.party, name: name || e.party, current: r2(b.current), d30: r2(b.d30), d60: r2(b.d60), d90: r2(b.d90), credit: r2(minus), total });
  }
  return rows.sort((a, b) => b.total - a.total);
}

export function partyStatement(db, kind, id, { from, to } = {}) {
  const code = kind === 'supplier' ? '2100' : kind === 'courier' ? '1150' : '1200';
  return ledger(db, code, { from, to, party: kind === 'courier' ? 'courier' : id });
}

export function overview(db) {
  const m = balances(db);
  const bal = code => { const a = account(db, code); const x = m.get(code) || { d: 0, c: 0 }; return a ? r2((x.d - x.c) * sign(a)) : 0; };
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const pl = profitAndLoss(db, { from: monthStart });
  return {
    cash: cashAccounts(db).map(a => ({ code: a.code, name: a.name, nameAr: a.nameAr, balance: bal(a.code) })),
    courier: bal('1150'), receivable: bal('1200'), payable: bal('2100'), stock: bal('1300'),
    vatDue: r2(bal('2200') - bal('1400') + bal('2210')), prepayments: bal('2300'),
    month: { from: monthStart, revenue: pl.revenue, gross: pl.gross, opex: pl.opex, net: pl.net },
    entries: db.journal.length, lockDate: db.settings.accounting?.lockDate || '', startDate: db.settings.accounting?.startDate || '',
  };
}
