// The studio side of Rana Gaber OS: the till, shifts and drawer, receiving accounts,
// price levels and packs, quotes, credit and installments, cash boxes, analytics, price lists
// and backups. The same way of working as the studio program, on the live system.
import { ensureAccounting, invoiceOrder, moneyDoc, post, reverse, nextNo, account, cashAccounts, balances, AccountingError } from './accounting.js';
import { LOCATIONS, FULL_ROLES } from './model.js';
import { assignBarcodes, validEan } from './barcode.js';
import { useMaterials } from './bouquets.js';
import { demoState, demoStep, resetPreview, resetForReal } from './demo.js';

const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
const DAY = 86400000;
export const METHODS = ['cash', 'card', 'instapay', 'wallet'];
const cairo = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false, weekday: 'short' });
const local = iso => { const p = Object.fromEntries(cairo.formatToParts(new Date(iso)).map(x => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24, wd: p.weekday }; };

export const FIRST_ACCOUNTS = [
  { id: 'instapay', method: 'instapay', name: 'InstaPay', nameAr: 'إنستاباي', number: '01110355674', gl: '1140', active: true },
  { id: 'wallet', method: 'wallet', name: 'Vodafone Cash', nameAr: 'فودافون كاش', number: '', gl: '', active: true },
  { id: 'card', method: 'card', name: 'Card machine', nameAr: 'ماكينة الكارت', number: '', gl: '1130', active: true },
];

// Collections and settings the till needs. Each receiving account has its own account in the books.
export function ensureTill(db) {
  ensureAccounting(db);
  for (const k of ['shifts', 'quotes']) if (!Array.isArray(db[k])) db[k] = [];
  db.settings.till ||= { accounts: FIRST_ACCOUNTS.map(a => ({ ...a })), maxDiscount: 0 };
  for (const a of db.settings.till.accounts) {
    if (a.gl && account(db, a.gl)) continue;
    const base = a.method === 'card' ? 1131 : 1141;
    let n = base; while (account(db, String(n))) n++;
    a.gl = String(n);
    db.accounts.push({ code: a.gl, name: a.name, nameAr: a.nameAr || a.name, type: 'asset', role: 'cash', system: true, active: true });
  }
}

export const clientBalance = (db, id) => r2(db.journal.reduce((s, je) => s + je.lines.reduce((x, l) => x + (l.a === '1200' && l.p === id ? l.d - l.c : 0), 0), 0));

// Cash that should be in the drawer: the float, cash sales, and every cash document made in the shift.
export function shiftTotals(db, s) {
  const t = { opening: r2(s.opening), sales: 0, orders: 0, cashSales: 0, byMethod: {}, credit: 0, discounts: 0, receipts: 0, refunds: 0, expenses: 0, movedIn: 0, movedOut: 0 };
  for (const o of db.orders) {
    if (o.shiftId !== s.id) continue;
    t.orders++; t.sales = r2(t.sales + o.total); t.discounts = r2(t.discounts + (o.discount || 0)); t.credit = r2(t.credit + (o.due || 0));
    for (const p of o.pays || []) { t.byMethod[p.method] = r2((t.byMethod[p.method] || 0) + p.amount); if (p.gl === '1101') t.cashSales = r2(t.cashSales + p.amount); }
  }
  for (const o of db.orders) for (const p of o.payments || []) if (p.shiftId === s.id) { t.byMethod[p.method] = r2((t.byMethod[p.method] || 0) + p.amount); if (p.gl === '1101') t.receipts = r2(t.receipts + p.amount); }
  for (const m of db.money) {
    if (m.shiftId !== s.id || m.status === 'void') continue;
    if (m.kind === 'client_receipt' && m.account === '1101') t.receipts = r2(t.receipts + m.amount);
    if (m.kind === 'expense' && m.account === '1101') t.expenses = r2(t.expenses + m.amount);
    if (m.kind === 'transfer' && m.to === '1101') t.movedIn = r2(t.movedIn + m.amount);
    if (m.kind === 'transfer' && m.account === '1101') t.movedOut = r2(t.movedOut + m.amount);
  }
  for (const r of db.returns) if (r.shiftId === s.id && r.refundAccount === '1101') t.refunds = r2(t.refunds + (r.amount || 0));
  t.expected = r2(t.opening + t.cashSales + t.receipts + t.movedIn - t.expenses - t.refunds - t.movedOut);
  return t;
}
export const openShiftOf = (db, userId) => (db.shifts || []).find(s => s.userId === userId && !s.closedAt) || null;

// What is still owed on each credit sale. The client's payments settle the oldest sale first,
// so what is left sits on the newest ones; inside a sale, on the last installments.
export function creditOrders(db, customerId, balance = clientBalance(db, customerId)) {
  const list = db.orders.filter(o => o.customerId === customerId && o.status === 'completed' && (o.due > 0 || (o.payment === 'credit' && o.due === undefined)))
    .map(o => ({ o, due: o.due ?? o.total })).sort((a, b) => b.o.createdAt.localeCompare(a.o.createdAt));
  let left = Math.max(0, balance);
  const today = local(new Date().toISOString()).date;
  return list.map(({ o, due }) => {
    const remaining = r2(Math.min(due, left)); left = r2(left - remaining);
    let rem = remaining;
    const plan = (o.installments || []).map(i => ({ ...i })).reverse().map(i => { const x = r2(Math.min(i.amount, rem)); rem = r2(rem - x); return { ...i, remaining: x, late: x > 0 && i.due < today }; }).reverse();
    const overdue = r2(plan.filter(i => i.late).reduce((a, i) => a + i.remaining, 0));
    return { id: o.id, invoiceId: o.invoiceId || '', date: o.createdAt, total: o.total, due, remaining, installments: plan, overdue };
  }).reverse();
}

const LEVEL_KEY = { 1: 'price', 2: 'wholesale', 3: 'half' };
// Price of one piece for a client: their own price, then their level, then the shelf price; packs have their own.
export function priceOf(p, { level = 1, special, pack = false } = {}) {
  if (special?.[p.sku] > 0) return Number(special[p.sku]);
  const lv = Number(p[LEVEL_KEY[level]]) || 0;
  const single = lv > 0 ? lv : p.price;
  if (pack && p.pack?.size > 1 && p.pack.price > 0) return Math.min(single, p.pack.price / p.pack.size);
  return single;
}

export function mountTill(app, { wrap, getDb, save, audit, move, row, nextId, clip, ownerOnly }) {
  const ready = async () => { const db = await getDb(); ensureTill(db); return db; };
  const full = req => FULL_ROLES.includes(req.user.role);
  const who = req => req.user?.name || 'staff';
  const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
  const guard = fn => wrap(async (req, res) => { try { await fn(req, res); } catch (e) { if (e instanceof AccountingError) return bad(res, e.message); throw e; } });
  const shiftView = (db, s) => (s ? { ...s, totals: s.closedAt && s.totals ? s.totals : shiftTotals(db, s) } : null);
  const lastClosed = (db, userId) => {
    const s = db.shifts.filter(x => x.userId === userId).sort((a, b) => b.openedAt.localeCompare(a.openedAt))[0];
    return s?.closedAt && Date.now() - Date.parse(s.closedAt) < 18 * 3600e3 ? s : null;
  };

  // Which account the money went into. With one account for the method it is chosen by itself.
  function pickAccount(db, method, id, offline) {
    if (method === 'cash') return { id: 'cash', gl: '1101', name: 'Studio till' };
    const list = db.settings.till.accounts.filter(a => a.method === method && a.active !== false);
    const hit = list.find(a => a.id === id) || (list.length === 1 || offline ? list[0] : null);
    if (hit) return hit;
    if (!list.length) throw new AccountingError('Add a receiving account for this way of paying first, from Cash boxes.');
    throw new AccountingError('Choose the account the money went into.');
  }

  /* ---------------------------------------------------------------- till settings */
  app.get('/api/admin/till', wrap(async (req, res) => {
    const db = await ready();
    res.json({ accounts: db.settings.till.accounts.filter(a => a.active !== false), all: full(req) ? db.settings.till.accounts : undefined, maxDiscount: db.settings.till.maxDiscount || 0, canPrice: full(req), shift: openShiftOf(db, req.user.id) ? { id: openShiftOf(db, req.user.id).id } : null });
  }));
  app.put('/api/admin/till', guard(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready(), b = req.body || {};
    if (Array.isArray(b.accounts)) {
      const old = new Map(db.settings.till.accounts.map(a => [a.id, a]));
      const next = [];
      for (const a of b.accounts.slice(0, 30)) {
        const name = clip(a.name, 60);
        if (name.length < 2) return bad(res, 'Name each receiving account.');
        if (!['card', 'instapay', 'wallet'].includes(a.method)) return bad(res, 'Choose card, InstaPay or wallet for each account.');
        const was = old.get(a.id);
        // The kind of an account that already has money in it stays as it is.
        next.push({ id: was?.id || `acc-${Date.now().toString(36)}${next.length}`, method: was?.method || a.method, name, nameAr: clip(a.nameAr, 60), number: clip(a.number, 60), gl: was?.gl || '', active: a.active !== false });
        old.delete(a.id);
      }
      for (const a of old.values()) next.push({ ...a, active: false });
      db.settings.till.accounts = next;
      ensureTill(db);
      for (const a of next) { const g = account(db, a.gl); if (g && !['1130', '1140'].includes(a.gl)) { g.name = a.name; g.nameAr = a.nameAr || a.name; } }
    }
    if (b.maxDiscount !== undefined) db.settings.till.maxDiscount = Math.max(0, Math.min(100, Number(b.maxDiscount) || 0));
    audit(db, req, 'till.settings', 'receiving accounts and limits');
    await save();
    res.json(db.settings.till);
  }));

  // Clients for the till: name, price level, limit and what they owe.
  app.get('/api/admin/till/clients', wrap(async (_req, res) => {
    const db = await ready();
    const owe = new Map();
    for (const je of db.journal) for (const l of je.lines) if (l.a === '1200' && l.p) owe.set(l.p, (owe.get(l.p) || 0) + l.d - l.c);
    res.json(db.customers.map(c => ({ id: c.id, name: c.name, phone: c.phone, area: c.area || '', level: c.level || 1, creditLimit: c.creditLimit || 0, specials: c.specials || {}, balance: r2(owe.get(c.id)) })));
  }));

  /* ---------------------------------------------------------------- sales */
  app.post('/api/admin/pos', guard(async (req, res) => {
    const db = await ready();
    const b = req.body || {};
    const { lines, customer, buyer = {} } = b;
    // A sale made on a device without internet, uploaded later: the same upload twice is the same sale.
    const offlineId = /^OFF-[A-Z0-9]{2,8}-\d{1,6}$/.test(String(b.offlineId || '')) ? b.offlineId : '';
    if (offlineId) {
      const done = db.orders.find(o => o.offlineId === offlineId);
      if (done) return res.status(200).json({ ...done, invoice: db.invoices.find(i => i.id === done.invoiceId) || null, duplicate: true });
    }
    const soldAt = (() => { const t = Date.parse(b.offlineAt || ''); return offlineId && t && t <= Date.now() + 5 * 60e3 && Date.now() - t < 60 * DAY ? new Date(t).toISOString() : new Date().toISOString(); })();
    // A trial sale still waiting on a device when the system was reset is let go.
    if (offlineId && db.meta.demo?.state === 'done' && soldAt < db.meta.demo.at) return res.status(200).json({ id: offlineId, total: 0, skipped: true });
    if (!Array.isArray(lines) || !lines.length) return bad(res, 'Scan or add at least one item.');
    const location = LOCATIONS.some(l => l.id === b.location) ? b.location : 'SHR';

    const digits = v => String(v || '').replace(/\D/g, '');
    let c = null;
    if (customer?.id) c = db.customers.find(x => x.id === customer.id) || null;
    if (!c && digits(customer?.phone).length >= 8) c = db.customers.find(x => digits(x.phone).endsWith(digits(customer.phone).slice(-10))) || null;
    const level = full(req) || offlineId ? ([1, 2, 3].includes(Number(b.level)) ? Number(b.level) : c?.level || 1) : (c?.level || 1);

    const priced = [];
    for (const l of lines.slice(0, 300)) {
      const v = db.variants.find(x => x.sku === l.sku || (x.barcode && x.barcode === l.sku));
      if (!v) return bad(res, `Unknown item ${l.sku}`);
      const p = db.products.find(x => x.sku === v.productSku);
      const qty = Number(l.qty) || 1;
      if (!(qty > 0) || qty > 100000) return bad(res, `Check the quantity of ${p.name}.`);
      const pack = !!l.pack && p.pack?.size > 1 && qty % p.pack.size === 0;
      let price = priceOf(p, { level, special: c?.specials, pack });
      if (l.price !== undefined && (full(req) || offlineId)) { const n = Number(l.price); if (!(n >= 0) || n > 1e6) return bad(res, `Check the price of ${p.name}.`); price = n; }
      const gross = r2(price * qty), disc = r2(Math.min(gross, Math.max(0, Number(l.discount) || 0)));
      if (disc > 0 && p.maxDisc > 0 && !full(req) && !offlineId && disc > gross * p.maxDisc / 100 + 0.01) return bad(res, `The most discount on ${p.name} is ${p.maxDisc}%.`);
      const col = p.colors.find(x => x.code === v.color) || { name: v.color, images: p.images || [] };
      priced.push({ sku: v.sku, productSku: p.sku, name: p.name, nameAr: p.nameAr, mto: true, color: col.name, size: v.size, qty, price, ...(disc ? { discount: disc } : {}), ...(pack ? { pack: p.pack.size, packName: p.pack.name || 'Carton' } : {}), ...(p.warranty ? { warranty: p.warranty } : {}), image: col.images?.[0] || p.images?.[0] || '' });
    }
    const subtotal = r2(priced.reduce((a, l) => a + l.price * l.qty, 0));
    const lineDisc = r2(priced.reduce((a, l) => a + (l.discount || 0), 0));
    const saleDisc = r2(Math.min(subtotal - lineDisc, Math.max(0, Number(b.discount) || 0)));
    const discount = r2(lineDisc + saleDisc), total = r2(subtotal - discount);
    const max = db.settings.till.maxDiscount;
    if (max > 0 && !full(req) && !offlineId && discount > subtotal * max / 100 + 0.01) return bad(res, `The most discount your account can give is ${max}%.`);

    // Payments: one or several, each into its own account. Whatever is not paid goes on the client's account.
    let asked = Array.isArray(b.payments) ? b.payments : b.payment === 'credit' ? [] : [{ method: b.payment || 'card', amount: total, account: b.account, payer: b.payer, ref: b.ref }];
    asked = asked.map(p => ({ ...p, amount: r2(p.amount) })).filter(p => p.amount > 0);
    if (asked.some(p => !METHODS.includes(p.method))) return bad(res, 'Choose how the client pays.');
    const other = r2(asked.filter(p => p.method !== 'cash').reduce((a, p) => a + p.amount, 0));
    if (other > total + 0.01) return bad(res, 'Card and transfer payments are more than the total.');
    const handed = r2(asked.filter(p => p.method === 'cash').reduce((a, p) => a + p.amount, 0));
    const cash = r2(Math.min(handed, total - other)), change = r2(handed - cash);
    const pays = asked.filter(p => p.method !== 'cash').map(p => { const a = pickAccount(db, p.method, p.account, !!offlineId); return { method: p.method, amount: p.amount, account: a.id, name: a.name, gl: a.gl, ...(clip(p.payer, 60) ? { payer: clip(p.payer, 60) } : {}), ...(clip(p.ref, 40) ? { ref: clip(p.ref, 40) } : {}) }; });
    if (cash > 0) pays.unshift({ method: 'cash', amount: cash, account: 'cash', name: 'Cash', gl: '1101' });
    const due = r2(total - other - cash);
    if (due > 0 && !c && digits(customer?.phone).length < 8) return bad(res, 'A sale on account needs the client’s mobile number.');
    if (due > 0 && c?.creditLimit > 0 && !full(req) && !offlineId) {
      const owes = clientBalance(db, c.id);
      if (owes + due > c.creditLimit + 0.01) return bad(res, `${c.name} owes EGP ${owes.toLocaleString('en-US')} and the limit is EGP ${c.creditLimit.toLocaleString('en-US')}. Take a payment or ask the owner.`, 409);
    }
    let installments;
    if (due > 0 && b.installments) {
      const n = Math.max(1, Math.min(36, Math.round(Number(b.installments.count) || 1))), every = Math.max(1, Math.min(365, Math.round(Number(b.installments.every) || 30)));
      const first = /^\d{4}-\d{2}-\d{2}$/.test(b.installments.first || '') ? b.installments.first : new Date(Date.now() + every * DAY).toISOString().slice(0, 10);
      const each = Math.floor((due / n) * 100) / 100;
      installments = Array.from({ length: n }, (_, i) => ({ n: i + 1, due: new Date(Date.parse(`${first}T12:00:00Z`) + i * every * DAY).toISOString().slice(0, 10), amount: i === n - 1 ? r2(due - each * (n - 1)) : each }));
    }

    if (!c && digits(customer?.phone).length >= 8) {
      c = { id: nextId(db.customers, 'C', 1001), name: clip(customer.name, 80) || 'Studio guest', phone: clip(customer.phone, 30), area: clip(customer.area, 60), source: customer.source || 'walk_in', consent: !!customer.consent, sizes: [], createdAt: new Date().toISOString(), notes: '' };
      db.customers.push(c);
    }
    const short = [];
    
    const shift = openShiftOf(db, req.user.id);
    const payment = !pays.length ? (due > 0 ? 'credit' : 'cash') : pays.length === 1 && !due ? pays[0].method : 'split';
    const order = {
      id: nextId(db.orders, 'RG', 1001), createdAt: soldAt, ...(offlineId ? { offlineId, uploadedAt: new Date().toISOString() } : {}), channel: 'boutique', source: customer?.source || c?.source || 'walk_in', campaign: '', fulfilment: 'in_store',
      customerId: c?.id || '', customer: c?.name || 'Studio guest', phone: c?.phone || '', area: c?.area || '', lines: priced, subtotal, shipping: 0, discount, total, payment, pays, due, ...(change ? { change } : {}), ...(installments ? { installments } : {}), ...(level > 1 ? { level } : {}),
      ...(clip(b.note, 200) ? { note: clip(b.note, 200) } : {}), ...(shift ? { shiftId: shift.id } : {}), status: 'completed', location, staff: who(req), staffId: req.user.id,
      history: [{ at: soldAt, status: 'completed', by: who(req), ...(offlineId ? { note: `Sold without internet as ${offlineId}` } : {}) }],
    };
    db.orders.push(order);
    // The materials of a bouquet sold on the spot leave the store with it.
    useMaterials(db, req, order, { row, move, force: true });
    const inv = invoiceOrder(db, order, who(req), { name: clip(buyer.name, 120) || undefined, taxNo: clip(buyer.taxNo, 30) || undefined });
    if (b.quoteId) { const q = db.quotes.find(x => x.id === b.quoteId); if (q && q.status === 'open') { q.status = 'converted'; q.orderId = order.id; } }
    audit(db, req, 'pos.sale', `${order.id} EGP ${order.total} · ${inv.id}${offlineId ? ` · offline ${offlineId}` : ''}`);
    if (short.length) audit(db, req, 'stock.below_zero', `Offline sale ${offlineId} took the count below zero: ${short.join(', ')}. Count these items.`);
    await save();
    res.status(201).json({ ...order, invoice: inv });
  }));

  /* ---------------------------------------------------------------- shifts and the drawer */
  app.get('/api/admin/shift', wrap(async (req, res) => {
    const db = await ready();
    const mine = openShiftOf(db, req.user.id), last = mine ? null : lastClosed(db, req.user.id);
    const all = full(req) || req.user.role === 'accountant';
    const list = db.shifts.filter(s => all || s.userId === req.user.id).sort((a, b) => b.openedAt.localeCompare(a.openedAt)).slice(0, 120);
    const moves = mine ? db.money.filter(m => m.shiftId === mine.id && m.status !== 'void').map(m => ({ id: m.id, at: m.at, kind: m.kind, amount: m.amount, note: m.note || m.payee, out: m.kind === 'expense' || (m.kind === 'transfer' && m.account === '1101') })).reverse() : [];
    res.json({ shift: shiftView(db, mine), last: last ? { id: last.id, closedAt: last.closedAt } : null, moves, list: list.map(s => shiftView(db, s)), expenseAccounts: db.accounts.filter(a => a.type === 'expense' && a.active !== false).map(a => ({ code: a.code, name: a.name })) });
  }));
  app.post('/api/admin/shift/open', guard(async (req, res) => {
    const db = await ready();
    if (openShiftOf(db, req.user.id)) return bad(res, 'Your shift is already open.', 409);
    const opening = r2(req.body?.opening);
    if (opening < 0) return bad(res, 'Check the opening cash.');
    const s = { id: nextNo(db, 'SH'), userId: req.user.id, user: who(req), openedAt: new Date().toISOString(), opening, closedAt: '', note: '' };
    db.shifts.push(s);
    audit(db, req, 'shift.opened', `${s.id} EGP ${opening}`);
    await save();
    res.status(201).json(shiftView(db, s));
  }));
  app.post('/api/admin/shift/close', guard(async (req, res) => {
    const db = await ready();
    const s = req.body?.id && full(req) ? db.shifts.find(x => x.id === req.body.id && !x.closedAt) : openShiftOf(db, req.user.id);
    if (!s) return bad(res, 'There is no open shift.', 409);
    if (req.body?.counted === '' || req.body?.counted === undefined || !(Number(req.body.counted) >= 0)) return bad(res, 'Count the drawer and type the cash in it.');
    const totals = shiftTotals(db, s), counted = r2(req.body.counted), diff = r2(counted - totals.expected);
    if (diff) {
      const je = post(db, { type: 'till_difference', ref: s.id, memo: `Drawer ${diff > 0 ? 'over' : 'short'} · ${s.user}`, lines: diff > 0 ? [{ a: '1101', d: diff }, { a: '6190', c: diff }] : [{ a: '6190', d: -diff }, { a: '1101', c: -diff }], by: who(req) }, { system: true });
      s.diffJournal = je.id;
    }
    Object.assign(s, { closedAt: new Date().toISOString(), counted, diff, totals, note: clip(req.body?.note, 200) });
    audit(db, req, 'shift.closed', `${s.id} counted EGP ${counted}, difference ${diff}`);
    await save();
    res.json(s);
  }));
  // A shift closed by mistake is carried on with the same drawer.
  app.post('/api/admin/shift/reopen', guard(async (req, res) => {
    const db = await ready();
    const s = lastClosed(db, req.user.id);
    if (!s || s.id !== req.body?.id) return bad(res, 'This shift cannot be carried on. Open a new one.', 409);
    if (s.diffJournal) { const je = db.journal.find(x => x.id === s.diffJournal); if (je && !je.reversedBy) reverse(db, je, who(req), 'shift carried on'); }
    for (const k of ['counted', 'diff', 'totals', 'diffJournal']) delete s[k];
    s.closedAt = ''; s.reopened = (s.reopened || 0) + 1;
    audit(db, req, 'shift.reopened', s.id);
    await save();
    res.json(shiftView(db, s));
  }));
  app.post('/api/admin/shift/move', guard(async (req, res) => {
    const db = await ready(), b = req.body || {};
    const s = openShiftOf(db, req.user.id);
    if (!s) return bad(res, 'Open a shift first.', 409);
    let doc;
    if (b.kind === 'expense') {
      if (account(db, b.expenseAccount)?.type !== 'expense') return bad(res, 'Choose what the expense is for.');
      doc = moneyDoc(db, 'expense', { amount: b.amount, expenseAccount: b.expenseAccount, account: '1101', note: clip(b.note, 200) }, who(req));
    } else if (b.kind === 'in' || b.kind === 'out') {
      doc = moneyDoc(db, 'transfer', { amount: b.amount, from: b.kind === 'in' ? '1110' : '1101', to: b.kind === 'in' ? '1101' : '1110', note: clip(b.note, 200) }, who(req));
    } else return bad(res, 'Choose what happened.');
    doc.shiftId = s.id;
    audit(db, req, `drawer.${b.kind}`, `${doc.id} EGP ${doc.amount}`);
    await save();
    res.status(201).json(doc);
  }));

  /* ---------------------------------------------------------------- quotes */
  app.get('/api/admin/quotes', wrap(async (_req, res) => { const db = await ready(); res.json([...db.quotes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 500)); }));
  app.post('/api/admin/quotes', guard(async (req, res) => {
    const db = await ready(), b = req.body || {};
    if (!Array.isArray(b.lines) || !b.lines.length) return bad(res, 'Scan or add at least one item.');
    const c = b.customer?.id ? db.customers.find(x => x.id === b.customer.id) : null;
    const lines = [];
    for (const l of b.lines.slice(0, 300)) {
      const v = db.variants.find(x => x.sku === l.sku), p = v && db.products.find(x => x.sku === v.productSku);
      if (!p) return bad(res, `Unknown item ${l.sku}`);
      const qty = Number(l.qty) || 1, col = p.colors.find(x => x.code === v.color);
      const price = full(req) && Number(l.price) >= 0 ? Number(l.price) : priceOf(p, { level: full(req) ? Number(b.level) || c?.level || 1 : c?.level || 1, special: c?.specials, pack: !!l.pack });
      lines.push({ sku: v.sku, name: p.name, color: col?.name || v.color, size: v.size, qty, price, discount: r2(Math.min(price * qty, Math.max(0, Number(l.discount) || 0))), ...(l.pack ? { pack: p.pack?.size } : {}), image: col?.images?.[0] || '' });
    }
    const subtotal = r2(lines.reduce((a, l) => a + l.price * l.qty - l.discount, 0)), discount = r2(Math.min(subtotal, Math.max(0, Number(b.discount) || 0)));
    const q = { id: nextNo(db, 'QT'), createdAt: new Date().toISOString(), validUntil: new Date(Date.now() + Math.max(1, Math.min(180, Number(b.validDays) || 14)) * DAY).toISOString().slice(0, 10), customerId: c?.id || '', customer: c?.name || clip(b.customer?.name, 80) || 'Studio guest', phone: c?.phone || clip(b.customer?.phone, 30), level: Number(b.level) || c?.level || 1, lines, subtotal, discount, total: r2(subtotal - discount), note: clip(b.note, 300), status: 'open', by: who(req) };
    db.quotes.push(q);
    audit(db, req, 'quote.created', `${q.id} EGP ${q.total}`);
    await save();
    res.status(201).json(q);
  }));
  app.post('/api/admin/quotes/:id/cancel', wrap(async (req, res) => {
    const db = await ready(); const q = db.quotes.find(x => x.id === req.params.id);
    if (!q) return bad(res, 'Not found', 404);
    if (q.status !== 'open') return bad(res, 'This quote is already closed.', 409);
    q.status = 'cancelled'; audit(db, req, 'quote.cancelled', q.id); await save(); res.json(q);
  }));

  /* ---------------------------------------------------------------- credit and installments */
  app.get('/api/admin/credit', wrap(async (_req, res) => {
    const db = await ready();
    const owe = new Map();
    for (const je of db.journal) for (const l of je.lines) if (l.a === '1200' && l.p) owe.set(l.p, (owe.get(l.p) || 0) + l.d - l.c);
    const rows = db.customers.map(c => {
      const balance = r2(owe.get(c.id)), orders = balance > 0 ? creditOrders(db, c.id, balance).filter(o => o.remaining > 0) : [];
      const next = orders.flatMap(o => o.installments).filter(i => i.remaining > 0).map(i => i.due).sort()[0] || '';
      return { id: c.id, name: c.name, phone: c.phone, area: c.area || '', level: c.level || 1, creditLimit: c.creditLimit || 0, specials: c.specials || {}, balance, overdue: r2(orders.reduce((a, o) => a + o.overdue, 0)), next, orders };
    });
    res.json({ clients: rows.sort((a, b) => b.overdue - a.overdue || b.balance - a.balance), total: r2(rows.reduce((a, r) => a + Math.max(0, r.balance), 0)), overdue: r2(rows.reduce((a, r) => a + r.overdue, 0)) });
  }));
  app.post('/api/admin/credit/clients', guard(async (req, res) => {
    const db = await ready(), b = req.body || {};
    const name = clip(b.name, 80), phone = clip(b.phone, 30), d = phone.replace(/\D/g, '');
    if (name.length < 2 || d.length < 8) return bad(res, 'Add the client’s name and mobile number.');
    if (db.customers.some(x => String(x.phone).replace(/\D/g, '').endsWith(d.slice(-10)))) return bad(res, 'A client with this mobile number is already there.', 409);
    const c = { id: nextId(db.customers, 'C', 1001), name, phone, area: clip(b.area, 60), source: 'walk_in', consent: !!b.consent, sizes: [], createdAt: new Date().toISOString(), notes: clip(b.notes, 300), ...(full(req) ? { level: [1, 2, 3].includes(Number(b.level)) ? Number(b.level) : 1, creditLimit: Math.max(0, Number(b.creditLimit) || 0) } : {}) };
    db.customers.push(c); audit(db, req, 'customer.created', `${c.id} ${c.name}`); await save();
    res.status(201).json(c);
  }));
  app.patch('/api/admin/credit/clients/:id', guard(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready(), b = req.body || {}; const c = db.customers.find(x => x.id === req.params.id);
    if (!c) return bad(res, 'Not found', 404);
    if (b.level !== undefined && [1, 2, 3].includes(Number(b.level))) c.level = Number(b.level);
    if (b.creditLimit !== undefined) c.creditLimit = Math.max(0, Number(b.creditLimit) || 0);
    if (b.specials && typeof b.specials === 'object') { const o = {}; for (const [k, v] of Object.entries(b.specials).slice(0, 500)) if (Number(v) > 0 && db.products.some(p => p.sku === k)) o[k] = Number(v); c.specials = o; }
    audit(db, req, 'customer.terms', `${c.id} level ${c.level || 1}, limit ${c.creditLimit || 0}`); await save();
    res.json(c);
  }));
  app.post('/api/admin/credit/receipt', guard(async (req, res) => {
    const db = await ready(), b = req.body || {};
    const c = db.customers.find(x => x.id === b.customerId);
    if (!c) return bad(res, 'Choose who paid.');
    if (!METHODS.includes(b.method)) return bad(res, 'Choose how the client pays.');
    const a = pickAccount(db, b.method, b.account);
    const doc = moneyDoc(db, 'client_receipt', { amount: b.amount, account: a.gl, customerId: c.id, note: clip(b.note, 200), reference: clip(b.ref, 40) }, who(req));
    Object.assign(doc, { method: b.method, payAccount: a.id, ...(clip(b.payer, 60) ? { payer: clip(b.payer, 60) } : {}) });
    const s = openShiftOf(db, req.user.id); if (s) doc.shiftId = s.id;
    audit(db, req, 'credit.receipt', `${doc.id} ${c.name} EGP ${doc.amount}`); await save();
    res.status(201).json({ ...doc, balance: clientBalance(db, c.id), client: c.name });
  }));

  /* ---------------------------------------------------------------- cash boxes */
  app.get('/api/admin/boxes', wrap(async (req, res) => {
    const db = await ready();
    const re = /^\d{4}-\d{2}-\d{2}$/, from = re.test(req.query.from || '') ? req.query.from : '', to = re.test(req.query.to || '') ? req.query.to : '';
    const m = balances(db), pay = new Map(db.settings.till.accounts.map(a => [a.gl, a]));
    const boxes = cashAccounts(db).map(a => { const x = m.get(a.code) || { d: 0, c: 0 }, p = pay.get(a.code); return { gl: a.code, name: a.name, method: p?.method || '', number: p?.number || '', in: r2(x.d), out: r2(x.c), balance: r2(x.d - x.c) }; });
    const inDay = iso => { const d = local(iso).date; return (!from || d >= from) && (!to || d <= to); };
    const moves = [];
    for (const o of db.orders) { if (o.channel !== 'boutique' || !inDay(o.createdAt)) continue; for (const p of o.pays || []) moves.push({ at: o.createdAt, doc: o.id, kind: 'sale', gl: p.gl, method: p.method, amount: p.amount, payer: p.payer || '', ref: p.ref || '', client: o.customerId ? o.customer : '', by: o.staff }); }
    for (const o of db.orders) for (const p of o.payments || []) if (inDay(p.at)) moves.push({ at: p.at, doc: o.id, kind: 'receipt', gl: p.gl, method: p.method, amount: p.amount, payer: '', ref: p.ref || '', client: o.customer, by: p.by });
    for (const d of db.money) { if (d.status === 'void' || d.kind !== 'client_receipt' || d.party === 'courier' || !inDay(d.date)) continue; moves.push({ at: d.at || d.date, doc: d.id, kind: 'receipt', gl: d.account, method: d.method || '', amount: d.amount, payer: d.payer || '', ref: d.reference || '', client: db.customers.find(c => c.id === d.party)?.name || '', by: d.by }); }
    for (const r of db.returns) { if (!r.amount || !r.refundAccount || !inDay(r.createdAt)) continue; moves.push({ at: r.createdAt, doc: r.id, kind: 'refund', gl: r.refundAccount, method: '', amount: -r.amount, payer: '', ref: '', client: db.orders.find(o => o.id === r.orderId)?.customer || '', by: r.by || '' }); }
    res.json({ boxes, moves: moves.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 1000), accounts: db.settings.till.accounts, maxDiscount: db.settings.till.maxDiscount || 0 });
  }));

  /* ---------------------------------------------------------------- analytics and advice */
  app.get('/api/admin/insights', wrap(async (req, res) => {
    const db = await ready();
    const days = Math.max(7, Math.min(365, Number(req.query.days) || 30)), now = Date.now(), since = now - days * DAY;
    const ok = o => o.status === 'completed', at = o => Date.parse(o.createdAt);
    const cur = db.orders.filter(o => ok(o) && at(o) >= since), prev = db.orders.filter(o => ok(o) && at(o) >= since - days * DAY && at(o) < since);
    const sum = l => r2(l.reduce((a, o) => a + o.total - (o.shipping || 0), 0));
    const vMap = new Map(db.variants.map(v => [v.sku, v])), pMap = new Map(db.products.map(p => [p.sku, p]));
    const hours = Array(24).fill(0), wd = { Sat: 0, Sun: 0, Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0 }, staff = {}, sold = {};
    let disc = 0, credit = 0, gross = 0;
    for (const o of cur) {
      const t = local(o.createdAt), v = o.total - (o.shipping || 0);
      hours[t.hour] += v; wd[t.wd] = (wd[t.wd] || 0) + v; disc += o.discount || 0; credit += o.due || 0; gross += o.subtotal || o.total;
      if (o.channel === 'boutique') { const s = staff[o.staff] ||= { name: o.staff, orders: 0, revenue: 0, discounts: 0, credit: 0, diff: 0, shifts: 0 }; s.orders++; s.revenue += o.total; s.discounts += o.discount || 0; s.credit += o.due || 0; }
      const share = o.subtotal ? (o.subtotal - (o.discount || 0)) / o.subtotal : 1;
      for (const l of o.lines) { const x = sold[l.productSku] ||= { sku: l.productSku, name: l.name, units: 0, revenue: 0, profit: 0 }; const rev = l.price * l.qty * share; x.units += l.qty; x.revenue += rev; x.profit += (db.settings.tax?.inclusive !== false ? rev / (1 + (Number(db.settings.tax?.rate) || 0) / 100) : rev) - (o.materialsCost || 0) * (l.price * l.qty / (o.subtotal || 1)); }
    }
    for (const s of db.shifts) if (s.closedAt && Date.parse(s.closedAt) >= since) { const x = staff[s.user] ||= { name: s.user, orders: 0, revenue: 0, discounts: 0, credit: 0, diff: 0, shifts: 0 }; x.shifts++; x.diff += s.diff || 0; }
    const items = Object.values(sold).map(x => ({ ...x, revenue: r2(x.revenue), profit: r2(x.profit) })).sort((a, b) => b.revenue - a.revenue);
    const all = items.reduce((a, x) => a + x.revenue, 0); let run = 0;
    for (const x of items) { run += x.revenue; x.grade = run - x.revenue < all * 0.8 ? 'A' : run - x.revenue < all * 0.95 ? 'B' : 'C'; }
    const dead = [], shortage = [];   // bouquets are made to order: there is nothing to run out or sit on a shelf
    const rate = db.settings.tax?.inclusive !== false ? 1 + (Number(db.settings.tax?.rate) || 0) / 100 : 1;
    const costP = p => (p.recipe || []).reduce((a, m) => a + m.qty * (vMap.get(m.sku)?.cost || 0), 0);
    const below = db.products.filter(p => p.status === 'active').map(p => { const cost = costP(p), low = Math.min(...[p.price, p.wholesale, p.half, p.pack?.size > 1 ? p.pack.price / p.pack.size : 0].filter(x => x > 0)); return { sku: p.sku, name: p.name, cost, price: r2(low), net: r2(low / rate) }; }).filter(x => x.cost > 0 && Number.isFinite(x.price) && x.net < x.cost);
    const revenue = sum(cur), before = sum(prev), cr = revenue ? credit / revenue : 0;
    const wdBest = Object.entries(wd).sort((a, b) => b[1] - a[1])[0], hBest = hours.indexOf(Math.max(...hours));
    const refunded = r2(db.returns.filter(r => Date.parse(r.createdAt) >= since).reduce((a, r) => a + (r.amount || 0), 0));
    const quotes = db.quotes.filter(q => Date.parse(q.createdAt) >= since), openQ = db.quotes.filter(q => q.status === 'open' && now - Date.parse(q.createdAt) > 3 * DAY);
    const tips = [], tip = (tone, text) => tips.push({ tone, text });
    const E = n => `EGP ${Math.round(n).toLocaleString('en-US')}`;
    if (before > 0) { const g = Math.round((revenue / before - 1) * 100); if (g >= 5) tip('green', `Sales are up ${g}% on the period before.`); else if (g <= -5) tip('red', `Sales are down ${-g}% on the period before.`); }
    if (shortage.length) tip('red', `${shortage.length} selling items run out within two weeks. Order them now.`);
    if (below.length) tip('red', `${below.length} items have a price below the cost of their materials. Fix them in Prices.`);
    if (dead.length) tip('amber', `${E(dead.reduce((a, x) => a + x.value, 0))} is tied up in items that did not sell for 60 days.`);
    if (cr > 0.3) tip('amber', `${Math.round(cr * 100)}% of sales went on account. Collect before selling more on credit.`);
    if (gross && disc / gross > 0.1) tip('amber', `Discounts took ${Math.round((disc / gross) * 100)}% of sales.`);
    if (openQ.length) tip('amber', `${openQ.length} quotes are open for more than 3 days. Call these clients.`);
    if (revenue) tip('green', `Busiest day: ${wdBest[0]}. Busiest hour: ${hBest}:00.`);
    res.json({
      days, revenue, before, orders: cur.length, discounts: r2(disc), credit: r2(credit), refunded, profit: r2(items.reduce((a, x) => a + x.profit, 0)),
      quotes: { made: quotes.length, won: quotes.filter(q => q.status === 'converted').length }, hours: hours.map(r2), weekdays: Object.entries(wd).map(([day, v]) => ({ day, value: r2(v) })),
      staff: Object.values(staff).map(s => ({ ...s, revenue: r2(s.revenue), discounts: r2(s.discounts), credit: r2(s.credit), diff: r2(s.diff) })).sort((a, b) => b.revenue - a.revenue), items: items.slice(0, 100), dead: dead.slice(0, 50), below: below.slice(0, 50), shortage: shortage.slice(0, 50), tips,
    });
  }));

  /* ---------------------------------------------------------------- prices, packs and Excel */
  const PRICE_FIELDS = ['price', 'wholesale', 'half'];
  function setPrices(p, b) {
    const n = (v, max = 1e6) => { const x = Number(v); return Number.isFinite(x) && x >= 0 && x <= max ? x : null; };
    for (const k of PRICE_FIELDS) if (b[k] !== undefined) { const v = n(b[k] || 0); if (v === null || (k === 'price' && !v)) throw new AccountingError(`Check the prices of ${p.name}.`); p[k] = r2(v); }
    if (b.maxDisc !== undefined) p.maxDisc = n(b.maxDisc || 0, 100) ?? 0;
    if (b.warranty !== undefined) p.warranty = Math.round(n(b.warranty || 0, 240) ?? 0);
    if (b.packSize !== undefined || b.packPrice !== undefined) { const size = Math.round(n(b.packSize ?? p.pack?.size ?? 0, 10000) ?? 0), price = r2(n(b.packPrice ?? p.pack?.price ?? 0) ?? 0); if (size > 1) p.pack = { name: 'Carton', size, price }; else delete p.pack; }
  }
  const priceRow = (db, p) => ({ sku: p.sku, name: p.name, nameAr: p.nameAr, category: p.category, status: p.status, cost: Math.max(0, ...db.variants.filter(v => v.productSku === p.sku).map(v => v.cost || 0)), price: p.price, wholesale: p.wholesale || 0, half: p.half || 0, maxDisc: p.maxDisc || 0, warranty: p.warranty || 0, packSize: p.pack?.size || 0, packPrice: p.pack?.price || 0 });
  app.get('/api/admin/prices', wrap(async (_req, res) => { const db = await getDb(); res.json({ rows: db.products.map(p => priceRow(db, p)), categories: db.settings.categories.map(c => ({ id: c.id, en: c.en, ar: c.ar })), rate: db.settings.tax?.inclusive !== false ? Number(db.settings.tax?.rate ?? 14) : 0 }); }));
  app.put('/api/admin/prices', guard(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb(); const rows = Array.isArray(req.body?.rows) ? req.body.rows.slice(0, 2000) : [];
    let n = 0;
    for (const b of rows) { const p = db.products.find(x => x.sku === b.sku); if (!p) continue; setPrices(p, b); p.updatedAt = new Date().toISOString(); p.updatedBy = who(req); n++; }
    audit(db, req, 'prices.updated', `${n} items`); await save(); res.json({ updated: n });
  }));
  app.post('/api/admin/prices/bulk', guard(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb(), b = req.body || {}, pct = Number(b.percent), round = [1, 5, 10, 50].includes(Number(b.round)) ? Number(b.round) : 1;
    const from = ['cost', ...PRICE_FIELDS].includes(b.from) ? b.from : b.field;
    if (!PRICE_FIELDS.includes(b.field) || !Number.isFinite(pct) || pct < -90 || pct > 500) return bad(res, 'Choose the price and a percentage between -90 and 500.');
    let n = 0;
    for (const p of db.products) { if (b.category && b.category !== 'all' && p.category !== b.category) continue; const base = from === 'cost' ? priceRow(db, p).cost : Number(p[from]) || 0; if (!base) continue; const v = Math.max(round, Math.round((base * (1 + pct / 100)) / round) * round); if (v !== p[b.field]) { p[b.field] = v; p.updatedAt = new Date().toISOString(); p.updatedBy = who(req); n++; } }
    audit(db, req, 'prices.bulk', `${b.field} ${pct}% from ${from} on ${b.category || 'all'}: ${n} items`); await save(); res.json({ updated: n });
  }));
  // Products from an Excel sheet: a known barcode, code or name is updated, a new one is added as a draft.
  app.post('/api/admin/prices/import', guard(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready(); const rows = Array.isArray(req.body?.rows) ? req.body.rows.slice(0, 3000) : [];
    if (!rows.length) return bad(res, 'The sheet is empty.');
    const key = x => String(x ?? '').trim().toLowerCase(), problems = [], plan = [], codes = new Set();
    const numOk = v => v === undefined || v === '' || (Number.isFinite(Number(v)) && Number(v) >= 0);
    rows.forEach((r, i) => {
      const line = i + 2, code = clip(r.barcode, 32).replace(/\s/g, ''), name = clip(r.name, 120);
      if (!name && !code) return;
      if (code && !/^[0-9A-Za-z\-.]{4,32}$/.test(code)) return problems.push(`Row ${line}: check the barcode ${code}.`);
      if (/^\d{13}$/.test(code) && !validEan(code)) return problems.push(`Row ${line}: the barcode ${code} has a wrong check digit.`);
      if (code && codes.has(code)) return problems.push(`Row ${line}: the barcode ${code} is in the sheet twice.`);
      if (code) codes.add(code);
      if (![r.cost, r.price, r.wholesale, r.half, r.studio, r.store].every(numOk)) return problems.push(`Row ${line}: prices and quantities must be numbers.`);
      const v = code ? db.variants.find(x => x.barcode === code) : null;
      const p = v ? db.products.find(x => x.sku === v.productSku) : name ? db.products.find(x => key(x.name) === key(name) || key(x.nameAr) === key(name) || key(x.sku) === key(name)) : null;
      if (p) return plan.push({ p, r });
      if (!name) return problems.push(`Row ${line}: no item has the barcode ${code}, and the name is empty.`);
      const cat = db.settings.categories.find(c => [c.id, c.en, c.ar].some(x => key(x) === key(r.category)));
      if (!cat) return problems.push(`Row ${line}: there is no category called “${clip(r.category, 40)}”.`);
      if (!(Number(r.price) > 0)) return problems.push(`Row ${line}: add the retail price.`);
      plan.push({ r, code, name, cat });
    });
    if (problems.length) return res.status(400).json({ error: `${problems.length} row${problems.length > 1 ? 's' : ''} to fix before importing.`, problems: problems.slice(0, 50) });
    const news = plan.filter(x => !x.p).length;
    if (req.body.dryRun) return res.json({ dryRun: true, added: news, updated: plan.length - news });
    const SHORT = { wedding: 'W', engagement: 'E', fatiha: 'F', 'katb-ketab': 'K' };
    const pick = r => Object.fromEntries(['price', 'wholesale', 'half'].filter(k => r[k] !== undefined && r[k] !== '').map(k => [k, r[k]]));
    for (const { p, r, code, name, cat } of plan) {
      // Existing items: prices only. Cost and quantities change through purchases and counts, so the books stay right.
      if (p) { setPrices(p, pick(r)); p.updatedAt = new Date().toISOString(); p.updatedBy = who(req); continue; }
      const prefix = `${SHORT[cat.id] || 'B'}-`, nums = db.products.filter(x => x.sku.startsWith(prefix)).map(x => Number(x.sku.slice(prefix.length)) || 0);
      const sku = `${prefix}${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(2, '0')}`, cost = r2(r.cost), vsku = `${sku}-STD-OS`;
      const n = { rank: db.products.filter(x => x.category === cat.id).length + 1, images: [], cost, sku, slug: (clip(r.nameEn, 120) || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || sku.toLowerCase(), name: clip(r.nameEn, 120) || name, nameAr: name, category: cat.id, collection: 'core', price: r2(r.price), line: '', lineAr: '', spec: '', material: '', fit: '', sizes: ['OS'], colors: [{ code: 'STD', name: 'Standard', nameAr: 'أساسي', hex: '#cccccc', images: [] }], status: 'draft', isNew: true };
      setPrices(n, pick(r)); db.products.push(n);
      db.variants.push({ sku: vsku, productSku: sku, color: 'STD', size: 'OS', barcode: code || '', cost });
      for (const l of LOCATIONS) { const qty = Math.round(Number(l.id === 'SHR' ? r.studio : r.store) || 0); db.stock.push({ sku: vsku, location: l.id, onHand: qty, reserved: 0 }); if (qty) move(db, req, 'count', vsku, l.id, qty, 'Excel import'); }
    }
    assignBarcodes(db);
    audit(db, req, 'products.imported', `${news} new, ${plan.length - news} updated`); await save();
    res.json({ added: news, updated: plan.length - news });
  }));

  /* ---------------------------------------------------------------- sample data, and the one-time reset */
  app.get('/api/admin/demo', wrap(async (req, res) => { if (ownerOnly(req, res)) return; const db = await getDb(); const s = demoState(db); res.json({ ...s, web: s.state === 'done' ? [] : resetPreview(db) }); }));
  app.post('/api/admin/demo/load', guard(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready(); const s = demoStep(db, Number(req.body?.step) || 0, who(req));
    if (s.state === 'ready') audit(db, req, 'demo.loaded', '');
    await save(); res.json(s);
  }));
  app.post('/api/admin/demo/reset', guard(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready();
    if (db.meta.demo?.state === 'done') return bad(res, 'The system was already reset. This works once only.', 409);
    if (!['reset', 'امسح'].includes(String(req.body?.confirm || '').trim().toLowerCase())) return bad(res, 'Type RESET to confirm.');
    const out = resetForReal(db, { keepWeb: req.body.keepWeb !== false, zeroStock: !!req.body.zeroStock, by: who(req) });
    audit(db, req, 'user.system_reset', `${out.kept} website orders kept`);
    await save(); res.json({ ...demoState(db), kept: out.kept });
  }));

  /* ---------------------------------------------------------------- backup copy */
  app.get('/api/admin/backup', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready(); const out = {};
    for (const k of Object.keys(db)) if (!['secrets', 'sessions', 'helper'].includes(k)) out[k] = db[k];
    out.users = db.users.map(u => ({ id: u.id, username: u.username, name: u.name, role: u.role, active: u.active }));
    audit(db, req, 'backup.downloaded', ''); await save();
    res.json({ app: 'Rana Gaber OS', at: new Date().toISOString(), data: out });
  }));
}
