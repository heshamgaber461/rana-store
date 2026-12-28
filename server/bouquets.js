// Made-to-order side of the system: bookings with an occasion date, deposits, the
// workshop stages, materials used for each bouquet, and what the client can follow.
//
// Money: every deposit or balance is held as a client prepayment (2300) until the
// bouquet is handed over; the invoice then turns it into a sale.
// Materials: taken from the store when work starts and held as work in progress (1350),
// then become the cost of the sale.
import { rideForOrder, cleanRide, noGo } from './ride.js';
import { ensureAccounting, invoiceOrder, post, AccountingError } from './accounting.js';
import { ensureTill, openShiftOf } from './till.js';
import { FULL_ROLES } from './model.js';

const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
const DAY = 86400000;
export const EVENT_TYPES = ['wedding', 'engagement', 'fatiha', 'katb-ketab', 'other'];
export const OPEN = ['new', 'confirmed', 'making', 'packed', 'out_for_delivery'];
export const cairoDay = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(t));
const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(Date.parse(v)) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;
export const daysUntil = d => Math.round((Date.parse(`${d}T12:00:00Z`) - Date.parse(`${cairoDay()}T12:00:00Z`)) / DAY);

// What the shop may tell anyone about dates: notice needed, and days that cannot take more work.
export function bookingInfo(db) {
  const b = db.settings.booking;
  const blocked = (b.blocked || []).filter(d => d >= cairoDay());
  const full = [];
  if (b.maxPerDay > 0) {
    const n = {};
    for (const o of db.orders) if (o.eventDate && o.eventDate >= cairoDay() && !['cancelled', 'returned'].includes(o.status)) n[o.eventDate] = (n[o.eventDate] || 0) + o.lines.reduce((a, l) => a + l.qty, 0);
    for (const [d, c] of Object.entries(n)) if (c >= b.maxPerDay) full.push(d);
  }
  return { depositPct: b.depositPct, leadDays: b.leadDays, closed: [...new Set([...blocked, ...full])].sort() };
}
export const paidOf = o => r2((o.payments || []).reduce((a, p) => a + p.amount, 0));
export const depositOf = (db, amount) => Math.round(amount * (Number(db.settings.booking.depositPct) || 0) / 100);

function retotal(db, o) {
  o.subtotal = r2(o.lines.reduce((a, l) => a + l.price * l.qty, 0));
  o.discount = r2(Math.min(o.subtotal, o.discount || 0));
  o.total = r2(o.subtotal - o.discount + (o.shipping || 0));
  o.depositDue = depositOf(db, o.subtotal - o.discount);
  o.paid = paidOf(o);
  o.remaining = r2(o.total - o.paid);
}

// Takes the materials of an order from the store. Returns what is missing when there is not enough.
export function useMaterials(db, req, o, { row, move, force = false }) {
  if (o.materials) return [];
  const need = new Map();
  for (const l of o.lines) {
    const p = db.products.find(x => x.sku === l.productSku);
    for (const m of p?.recipe || []) need.set(m.sku, r2((need.get(m.sku) || 0) + m.qty * l.qty));
  }
  const short = [], take = [];
  for (const [sku, qty] of need) {
    const v = db.variants.find(x => x.sku === sku), p = v && db.products.find(x => x.sku === v.productSku);
    if (!v || !p) continue;
    const have = r2(Math.max(0, row(db, sku, 'WH').onHand));
    if (have < qty) short.push({ sku, name: p.nameAr || p.name, need: qty, have, unit: p.unit || '' });
    take.push({ sku, name: p.nameAr || p.name, unit: p.unit || '', qty: r2(Math.min(have, qty)), cost: Number(v.cost) || 0 });
  }
  if (short.length && !force) return short;
  o.materials = take.filter(t => t.qty > 0);
  o.materialsCost = r2(o.materials.reduce((a, t) => a + t.qty * t.cost, 0));
  for (const t of o.materials) { const r = row(db, t.sku, 'WH'); r.onHand = r2(r.onHand - t.qty); move(db, req, 'used', t.sku, 'WH', -t.qty, o.id); }
  if (o.materialsCost) post(db, { type: 'materials', ref: o.id, memo: `Materials for ${o.id}`, lines: [{ a: '1350', d: o.materialsCost }, { a: '1300', c: o.materialsCost }], by: req.user?.name || 'system' }, { system: true });
  return [];
}

export function mountBouquets(app, x) {
  const { wrap, getDb, save, after, audit, move, row, nextId, clip, by, egMobile, tooMany, ipOf, promoFor, zoneFee, randomHex, alertNewOrder, metaPurchase, startCard, ownerOnly } = x;
  const who = req => req.user?.name || 'staff';
  const bad = (res, msg, code = 400, more = {}) => res.status(code).json({ error: msg, ...more });
  const guard = fn => wrap(async (req, res) => { try { await fn(req, res); } catch (e) { if (e instanceof AccountingError) return bad(res, e.message); throw e; } });
  const ready = async () => { const db = await getDb(); ensureTill(db); return db; };
  const sane = o => ({ ...o, paid: paidOf(o), remaining: r2(o.total - paidOf(o)) });

  function takeMoney(db, req, o, b, kind) {
    const amount = r2(b.amount), left = r2(o.total - paidOf(o));
    if (!(amount > 0)) throw new AccountingError('Enter an amount above zero.');
    if (amount > left + 0.01) throw new AccountingError(`Only EGP ${left.toLocaleString('en-US')} is left on this order.`);
    let a;
    if (b.method === 'cash') a = { id: 'cash', gl: '1101', name: 'Cash' };
    else {
      const list = db.settings.till.accounts.filter(k => k.method === b.method && k.active !== false);
      a = list.find(k => k.id === b.account) || (list.length === 1 ? list[0] : null);
      if (!a) throw new AccountingError(list.length ? 'Choose the account the money went into.' : 'Choose how the client pays.');
    }
    const shift = openShiftOf(db, req.user.id);
    const pay = { id: `P${(o.payments || []).length + 1}`, at: new Date().toISOString(), kind, amount, method: b.method, account: a.id, name: a.name, gl: a.gl, ...(clip(b.ref, 60) ? { ref: clip(b.ref, 60) } : {}), by: who(req), ...(shift ? { shiftId: shift.id } : {}) };
    const je = post(db, { type: 'prepayment', ref: o.id, memo: `${kind === 'deposit' ? 'Deposit' : 'Payment'} for ${o.id} · ${o.customer}`, lines: [{ a: a.gl, d: amount }, { a: '2300', c: amount, p: o.customerId || o.id }], by: who(req) }, { system: true });
    pay.journalId = je?.id;
    (o.payments ||= []).push(pay);
    retotal(db, o);
    o.history.push({ at: pay.at, status: kind, by: who(req), note: `EGP ${amount} · ${a.name}` });
    if (o.status === 'new' && o.paid >= o.depositDue - 0.01) { o.status = 'confirmed'; o.history.push({ at: pay.at, status: 'confirmed', by: who(req) }); }
    return pay;
  }

  // One way of making an order, for the website and for bookings taken by the team.
  function makeOrder(db, req, b, { staff = false } = {}) {
    const raw = b.customer || {}, phone = egMobile(raw.phone);
    const customer = { name: clip(raw.name, 80), phone, email: clip(raw.email, 120), area: clip(raw.area, 60), address: clip(raw.address, 300), consent: !!raw.consent };
    const fail = (msg, code = 400, more = {}) => { throw Object.assign(new Error(msg), { http: code, more }); };
    if (!customer.name) fail('Please add the name.', 400, { field: 'name' });
    if (!customer.phone) fail('Please enter an Egyptian mobile number, like 010 1234 5678.', 400, { field: 'phone' });
    if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) fail('Please check the email address.', 400, { field: 'email' });
    if (!Array.isArray(b.lines) || !b.lines.length || b.lines.length > 30) fail('Add at least one bouquet.');
    const fulfilment = b.fulfilment === 'pickup' ? 'pickup' : 'delivery';
    if (fulfilment === 'delivery' && !staff && (!customer.area || customer.address.length < 5)) fail('Please add your city and address.', 400, { field: 'address' });
    if (fulfilment === 'delivery' && !staff) {
      if ((db.settings.deliveryZones || []).find(z => z.area === customer.area)?.off) fail('We do not deliver there. You can take the bouquet from New Cairo or Suez.', 400, { field: 'area' });
      const at = rideForOrder(db.settings.ride, b.ride);
      if (at?.far || noGo(db.settings.deliveryZones, at)) fail('We do not deliver there. You can take the bouquet from New Cairo or Suez.', 400, { field: 'address' });
    }
    const eventDate = clip(b.eventDate, 10);
    if (!isDay(eventDate)) fail('Please choose the date.', 400, { field: 'eventDate' });
    const left = daysUntil(eventDate), info = bookingInfo(db);
    if (left < 0) fail('This date has passed.', 400, { field: 'eventDate' });
    if (left > 730) fail('Please check the date.', 400, { field: 'eventDate' });
    if (!staff && left < info.leadDays) fail('This date is too close to book online. Message us on WhatsApp and we will see what we can do.', 409, { field: 'eventDate', soon: true });
    if (!staff && info.closed.includes(eventDate)) fail('This date is fully booked. Choose another date or message us on WhatsApp.', 409, { field: 'eventDate', full: true });

    const lines = [];
    for (const l of b.lines) {
      const v = by(db.variants, 'sku', String(l?.sku || '')), p = v && db.products.find(k => k.sku === v.productSku);
      if (!p || p.isMaterial || (!staff && p.status !== 'active')) fail('One of the items is no longer available. Please refresh your bag.', 400, { sku: l?.sku });
      const qty = Math.max(1, Math.min(50, Math.round(Number(l.qty) || 1))), col = p.colors.find(c => c.code === v.color) || { name: '', images: [] };
      let price = p.price;
      if (staff && l.price !== undefined) { price = Number(l.price); if (!(price >= 0) || price > 1e6) fail(`Check the price of ${p.name}.`); }
      const own = staff && p.custom && clip(l.name, 80);
      lines.push({ sku: v.sku, productSku: p.sku, name: own || p.name, nameAr: own || p.nameAr, color: col.name, size: v.size, qty, price, image: col.images?.[0] || '', mto: true, ...(clip(l.note, 200) ? { note: clip(l.note, 200) } : {}) });
    }
    const subtotal = r2(lines.reduce((a, l) => a + l.price * l.qty, 0));
    const promo = b.promo ? promoFor(db, b.promo, subtotal, fulfilment) : {};
    if (promo.error) fail(promo.error, 400, { field: 'promo' });
    const byCar = !staff && db.settings.ride?.on, fee = fulfilment === 'pickup' || byCar ? 0 : staff && b.shipping !== undefined && b.shipping !== '' ? Math.max(0, Number(b.shipping) || 0) : zoneFee(db, customer.area);
    const digits = v => String(v || '').replace(/\D/g, '');
    let c = db.customers.find(k => digits(k.phone).endsWith(customer.phone.slice(-10)));
    if (!c) {
      c = { id: nextId(db.customers, 'C', 1001), name: customer.name, phone: customer.phone, area: customer.area, source: clip(b.source, 30) || 'website', consent: customer.consent, sizes: [], createdAt: new Date().toISOString(), notes: '' };
      db.customers.push(c);
    }
    const now = new Date().toISOString();
    const o = {
      id: nextId(db.orders, 'RG', 1001), key: randomHex(8), createdAt: now, booking: true, channel: staff ? 'direct' : 'online', source: clip(b.source, 30) || 'website', campaign: clip(b.campaign, 80),
      fulfilment, eventDate, eventType: EVENT_TYPES.includes(b.eventType) ? b.eventType : 'other', customerId: c.id, customer: customer.name, phone: customer.phone, area: customer.area, address: customer.address, email: customer.email,
      ...(b.ride || byCar ? { ride: rideForOrder(db.settings.ride, b.ride || {}) } : {}), lines, subtotal, discount: staff ? r2(Math.max(0, Number(b.discount) || 0)) : promo.discount || 0, promo: promo.code || undefined,
      shipping: promo.freeDelivery ? 0 : fee ?? 0, shippingTbd: fulfilment === 'delivery' && fee == null && !promo.freeDelivery, installation: 0,
      payment: ['instapay', 'wallet', 'card', 'cash'].includes(b.payment) ? b.payment : 'instapay', payments: [], status: 'new', location: 'SHR', staff: staff ? who(req) : 'Online desk', note: clip(b.note, 600), cardText: clip(b.cardText, 200),
      history: [{ at: now, status: 'new', by: staff ? who(req) : 'storefront' }],
    };
    retotal(db, o);
    db.orders.push(o);
    if (promo.code) { const p = db.settings.promos.find(k => k.code === promo.code); p.used = (p.used || 0) + 1; }
    return o;
  }
  const answer = (res, e) => { if (e.http) return bad(res, e.message, e.http, e.more); throw e; };

  /* ---------------------------------------------------------------- website */
  app.post('/api/orders', wrap(async (req, res) => {
    const db = await ready(), b = req.body || {};
    const phone = egMobile(b.customer?.phone);
    const ref = clip(b.ref, 40);
    const dup = ref && db.orders.find(o => o.clientRef === ref && Date.now() - new Date(o.createdAt) < 30 * 60e3);
    const out = o => ({ id: o.id, key: o.key, total: o.total, depositDue: o.depositDue, shippingTbd: o.shippingTbd, fulfilment: o.fulfilment, payment: o.payment, checkoutUrl: o.paymob?.checkoutUrl });
    if (dup) return res.status(200).json(out(dup));
    const wait = tooMany(`order:${ipOf(req)}`, 8, 10 * 60e3) || (phone && tooMany(`order-phone:${phone}`, 5, 60 * 60e3));
    if (wait) return bad(res, 'Too many orders in a short time. Please message us on WhatsApp and we will help.', 429);
    let o;
    try { o = makeOrder(db, req, { ...b, source: clip(b.source || 'website', 30) }); } catch (e) { return answer(res, e); }
    if (ref) o.clientRef = ref;
    audit(db, req, 'order.created', `${o.id} · ${o.lines.length} item(s) · EGP ${o.total} · ${o.eventDate}`);
    let note = '';
    if (o.payment === 'card') note = await startCard(db, req, o);
    await save();
    after(() => alertNewOrder(db, o));
    after(() => metaPurchase(db, req, o, b.browser || {}));
    res.status(201).json({ ...out(o), ...(note ? { note } : {}) });
  }));

  // What the client sees about her own order (she holds its key).
  const view = (db, o) => ({
    id: o.id, key: o.key, createdAt: o.createdAt, status: o.status, eventDate: o.eventDate, eventType: o.eventType, fulfilment: o.fulfilment, area: o.area, customer: o.customer.split(/\s+/)[0],
    lines: o.lines.map(l => ({ name: l.name, nameAr: l.nameAr, qty: l.qty, price: l.price, image: l.image, sku: l.productSku })), subtotal: o.subtotal, discount: o.discount, shipping: o.shipping, shippingTbd: !!o.shippingTbd, total: o.total, ride: o.ride && { from: o.ride.from, low: o.ride.low, high: o.ride.high, far: o.ride.far },
    depositDue: o.depositDue, paid: paidOf(o), remaining: r2(o.total - paidOf(o)), payment: o.payment, paymentStatus: o.paymentStatus || '', steps: o.history.filter(h => OPEN.includes(h.status) || ['completed', 'cancelled'].includes(h.status)).map(h => ({ status: h.status, at: h.at })),
  });
  app.get('/api/orders/:id/status', wrap(async (req, res) => {
    const db = await getDb(), o = db.orders.find(k => k.id === req.params.id);
    if (!o || !o.key || String(req.query.k || '') !== o.key) return bad(res, 'Order not found', 404);
    res.json(view(db, o));
  }));
  app.post('/api/orders/track', wrap(async (req, res) => {
    const wait = tooMany(`track:${ipOf(req)}`, 12, 10 * 60e3);
    if (wait) return bad(res, 'Too many tries. Please wait a few minutes.', 429);
    const db = await getDb(), phone = egMobile(req.body?.phone), id = clip(req.body?.id, 20).toUpperCase().replace(/^(RG)?-?(\d+)$/, 'RG-$2');
    const o = phone && db.orders.find(k => k.id === id && k.phone === phone && k.key);
    if (!o) return bad(res, 'No order with this number and mobile.', 404);
    res.json({ id: o.id, key: o.key });
  }));

  /* ---------------------------------------------------------------- bookings taken by the team */
  app.post('/api/admin/orders', guard(async (req, res) => {
    const db = await ready(), b = req.body || {};
    // A booking written without internet and uploaded later is made once.
    const offlineId = /^OFF-[A-Z0-9]{2,8}-\d{1,6}$/.test(String(b.offlineId || '')) ? b.offlineId : '';
    if (offlineId) { const done = db.orders.find(o => o.offlineId === offlineId); if (done) return res.status(200).json(sane(done)); }
    let o;
    try { o = makeOrder(db, req, b, { staff: true }); } catch (e) { return answer(res, e); }
    if (offlineId) { o.offlineId = offlineId; o.history[0].note = `Written without internet as ${offlineId}`; }
    if (Number(b.deposit?.amount) > 0) takeMoney(db, req, o, b.deposit, 'deposit');
    audit(db, req, 'order.booked', `${o.id} · EGP ${o.total} · ${o.eventDate}`);
    await save();
    res.status(201).json(sane(o));
  }));

  app.post('/api/admin/orders/:id/payments', guard(async (req, res) => {
    const db = await ready(), o = db.orders.find(k => k.id === req.params.id);
    if (!o?.booking) return bad(res, 'Not found', 404);
    if (['cancelled', 'returned', 'completed'].includes(o.status)) return bad(res, 'This order is closed.', 409);
    const p = takeMoney(db, req, o, req.body || {}, paidOf(o) < o.depositDue ? 'deposit' : 'balance');
    audit(db, req, 'order.payment', `${o.id} EGP ${p.amount} · ${p.name}`);
    await save();
    res.status(201).json(sane(o));
  }));

  app.put('/api/admin/orders/:id', guard(async (req, res) => {
    const db = await ready(), saved = db.orders.find(k => k.id === req.params.id), b = req.body || {};
    if (!saved?.booking) return bad(res, 'Not found', 404);
    if (['cancelled', 'returned', 'completed'].includes(saved.status)) return bad(res, 'This order is closed.', 409);
    const o = structuredClone(saved);   // changed only when everything checks out
    const before = JSON.stringify([o.eventDate, o.total, o.shipping, o.discount]);
    if (b.eventDate !== undefined) { if (!isDay(b.eventDate)) return bad(res, 'Please choose the date.'); o.eventDate = b.eventDate; }
    if (EVENT_TYPES.includes(b.eventType)) o.eventType = b.eventType;
    if (['pickup', 'delivery'].includes(b.fulfilment)) { o.fulfilment = b.fulfilment; if (o.fulfilment === 'pickup') { o.shipping = 0; o.shippingTbd = false; } }
    for (const [k, n] of [['area', 60], ['address', 300], ['note', 600], ['internal', 600], ['cardText', 200]]) if (b[k] !== undefined) o[k] = clip(b[k], n);
    if (b.shipping !== undefined && b.shipping !== '' && o.fulfilment === 'delivery') { o.shipping = r2(Math.max(0, Number(b.shipping) || 0)); o.shippingTbd = false; }
    if (b.discount !== undefined) o.discount = r2(Math.max(0, Number(b.discount) || 0));
    if (Array.isArray(b.prices)) b.prices.forEach((p, i) => { const n = Number(p); if (o.lines[i] && n >= 0 && n <= 1e6) o.lines[i].price = r2(n); });
    const total = r2(o.lines.reduce((a, l) => a + l.price * l.qty, 0) - Math.min(o.discount, 1e9) + o.shipping);
    if (total < paidOf(o) - 0.01) return bad(res, 'The new total is less than what the client already paid.', 409);
    retotal(db, o);
    Object.assign(saved, o);
    if (before !== JSON.stringify([o.eventDate, o.total, o.shipping, o.discount])) saved.history.push({ at: new Date().toISOString(), status: 'edited', by: who(req), note: `${o.eventDate} · EGP ${o.total}` });
    audit(db, req, 'order.edited', o.id);
    await save();
    res.json(sane(saved));
  }));

  const FLOW = { new: ['confirmed', 'cancelled'], confirmed: ['making', 'cancelled'], making: ['packed', 'cancelled'], packed: ['out_for_delivery', 'completed', 'cancelled'], out_for_delivery: ['completed', 'cancelled'], completed: [], cancelled: [], returned: [] };
  app.patch('/api/admin/orders/:id', guard(async (req, res) => {
    const db = await ready(), o = db.orders.find(k => k.id === req.params.id), b = req.body || {}, next = b.status;
    if (!o) return bad(res, 'Not found', 404);
    if (!o.booking || !FLOW[o.status]?.includes(next)) return bad(res, `An order that is ${o.status.replace(/_/g, ' ')} cannot move to ${String(next).replace(/_/g, ' ')}.`, 409);
    if (next === 'making') {
      const short = useMaterials(db, req, o, { row, move, force: !!b.force });
      if (short.length) return bad(res, 'Some materials are not enough for this order.', 409, { short });
    }
    if (['out_for_delivery', 'completed'].includes(next) && o.shippingTbd) return bad(res, 'Set the delivery fee first.', 409, { needs: 'shipping' });
    if (next === 'completed') {
      if (b.collect && r2(o.total - paidOf(o)) > 0) takeMoney(db, req, o, { ...b.collect, amount: r2(o.total - paidOf(o)) }, 'balance');
      const left = r2(o.total - paidOf(o));
      if (left > 0 && !(o.fulfilment === 'delivery' && b.courier)) return bad(res, `EGP ${left.toLocaleString('en-US')} is still to be collected.`, 409, { needs: 'balance', left });
      o.invoiceDue = left;
    }
    if (next === 'cancelled') {
      const paid = paidOf(o);
      if (paid > 0) {
        if (!['refund', 'keep'].includes(b.deposit)) return bad(res, 'Choose what happens to the money the client paid.', 409, { needs: 'deposit', paid });
        const back = b.deposit === 'refund' ? o.payments.map(p => ({ a: p.gl, c: p.amount })) : [{ a: '4400', c: paid }];
        post(db, { type: b.deposit === 'refund' ? 'prepayment_refund' : 'deposit_kept', ref: o.id, memo: `${b.deposit === 'refund' ? 'Money returned' : 'Deposit kept'} · ${o.id}`, lines: [{ a: '2300', d: paid, p: o.customerId || o.id }, ...back], by: who(req) }, { system: true });
        o.depositOutcome = b.deposit;
      }
      if (o.materialsCost) {
        const back = !!b.materialsBack;
        if (back) for (const t of o.materials) { const r = row(db, t.sku, 'WH'); r.onHand = r2(r.onHand + t.qty); move(db, req, 'release', t.sku, 'WH', t.qty, o.id); }
        post(db, { type: 'materials', ref: o.id, memo: `Cancelled ${o.id}`, lines: [{ a: back ? '1300' : '5210', d: o.materialsCost }, { a: '1350', c: o.materialsCost }], by: who(req) }, { system: true });
      }
    }
    o.status = next;
    o.history.push({ at: new Date().toISOString(), status: next, by: who(req), ...(clip(b.reason, 200) ? { note: clip(b.reason, 200) } : {}) });
    if (next === 'completed') { ensureAccounting(db); invoiceOrder(db, o, who(req)); }
    audit(db, req, 'order.status', `${o.id} → ${next}`);
    await save();
    res.json(sane(o));
  }));

  /* ---------------------------------------------------------------- booking rules */
  app.put('/api/admin/booking', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb(), b = req.body || {}, s = db.settings.booking;
    if (b.depositPct !== undefined) s.depositPct = Math.max(0, Math.min(100, Math.round(Number(b.depositPct) || 0)));
    if (b.leadDays !== undefined) s.leadDays = Math.max(0, Math.min(120, Math.round(Number(b.leadDays) || 0)));
    if (b.maxPerDay !== undefined) s.maxPerDay = Math.max(0, Math.min(500, Math.round(Number(b.maxPerDay) || 0)));
    if (Array.isArray(b.blocked)) s.blocked = [...new Set(b.blocked.filter(isDay))].sort().slice(0, 400);
    if (b.ride) db.settings.ride = cleanRide(db.settings.ride, b.ride);
    audit(db, req, 'booking.rules', `${s.depositPct}% · ${s.leadDays} days · ${s.maxPerDay || 'no'} limit · ${s.blocked.length} closed days`);
    await save();
    res.json({ ...s, ride: db.settings.ride });
  }));

  /* ---------------------------------------------------------------- materials and recipes */
  app.get('/api/admin/materials', wrap(async (_req, res) => {
    const db = await getDb();
    const usedBy = {};
    for (const p of db.products) for (const m of p.recipe || []) usedBy[m.sku] = (usedBy[m.sku] || 0) + 1;
    // What the confirmed orders that did not start yet will need.
    const ahead = {};
    for (const o of db.orders) if (['new', 'confirmed'].includes(o.status)) for (const l of o.lines) for (const m of db.products.find(p => p.sku === l.productSku)?.recipe || []) ahead[m.sku] = r2((ahead[m.sku] || 0) + m.qty * l.qty);
    res.json(db.products.filter(p => p.isMaterial && p.status !== 'archived').map(p => {
      const v = by(db.variants, 'productSku', p.sku), onHand = row(db, v.sku, 'WH').onHand;
      return { sku: v.sku, productSku: p.sku, name: p.nameAr || p.name, unit: p.unit || '', cost: Number(v.cost) || 0, min: p.min || 0, onHand, needed: ahead[v.sku] || 0, usedBy: usedBy[v.sku] || 0 };
    }));
  }));
  app.post('/api/admin/materials', wrap(async (req, res) => {
    const db = await getDb(), b = req.body || {}, name = clip(b.name, 80);
    if (name.length < 2) return bad(res, 'Add the name of the material.');
    if (db.products.some(p => p.isMaterial && p.status !== 'archived' && p.nameAr === name)) return bad(res, 'This material is already on the list.', 409);
    const cost = r2(b.cost), qty = r2(b.qty);
    if (cost < 0 || qty < 0) return bad(res, 'Check the numbers.');
    const n = Math.max(100, ...db.products.filter(p => /^M-\d+$/.test(p.sku)).map(p => Number(p.sku.slice(2)))) + 1, sku = `M-${n}`, vsku = `${sku}-OS`;
    db.products.push({ rank: 9000 + n, images: [], sku, slug: sku.toLowerCase(), name, nameAr: name, category: 'materials', collection: 'core', price: 0, line: '', lineAr: '', spec: '', isMaterial: true, unit: clip(b.unit, 20) || 'قطعة', min: Math.max(0, r2(b.min)), sizes: ['OS'], colors: [{ code: 'STD', name: 'Standard', nameAr: 'أساسي', hex: '#cccccc', images: [] }], status: 'internal', isNew: false });
    db.variants.push({ sku: vsku, productSku: sku, color: 'STD', size: 'OS', barcode: '', cost });
    db.stock.push({ sku: vsku, location: 'SHR', onHand: 0, reserved: 0 }, { sku: vsku, location: 'WH', onHand: 0, reserved: 0 });
    ensureAccounting(db);
    if (qty > 0) { row(db, vsku, 'WH').onHand = qty; move(db, req, 'count', vsku, 'WH', qty, 'Opening count'); }
    x.assignBarcodes(db);
    audit(db, req, 'material.created', `${sku} ${name}`);
    await save();
    res.status(201).json({ sku: vsku });
  }));
  app.put('/api/admin/materials/:sku', wrap(async (req, res) => {
    const db = await getDb(), b = req.body || {}, v = by(db.variants, 'sku', req.params.sku), p = v && db.products.find(k => k.sku === v.productSku);
    if (!p?.isMaterial) return bad(res, 'Not found', 404);
    if (b.name !== undefined && clip(b.name, 80).length > 1) { p.nameAr = clip(b.name, 80); p.name = p.nameAr; }
    if (b.unit !== undefined) p.unit = clip(b.unit, 20);
    if (b.min !== undefined) p.min = Math.max(0, r2(b.min));
    const have = row(db, v.sku, 'WH').onHand;
    if (b.cost !== undefined && r2(b.cost) !== v.cost) { if (have > 0) return bad(res, 'The cost changes by itself when you receive a purchase. It can be typed only while the stock is zero.', 409); v.cost = Math.max(0, r2(b.cost)); }
    if (b.archive) { if (have > 0) return bad(res, 'Count this material to zero first.', 409); p.status = 'archived'; for (const k of db.products) if (k.recipe) k.recipe = k.recipe.filter(m => m.sku !== v.sku); }
    audit(db, req, 'material.updated', `${p.sku} ${p.nameAr}`);
    await save();
    res.json({ ok: true });
  }));
  app.put('/api/admin/products/:sku/recipe', wrap(async (req, res) => {
    const db = await getDb(), p = by(db.products, 'sku', req.params.sku);
    if (!p || p.isMaterial) return bad(res, 'Not found', 404);
    const list = [];
    for (const m of (req.body?.recipe || []).slice(0, 60)) {
      const v = by(db.variants, 'sku', m.sku), q = r2(m.qty);
      if (!v || !db.products.find(k => k.sku === v.productSku)?.isMaterial || !(q > 0) || q > 10000) return bad(res, 'Check the materials and the quantities.');
      if (!list.some(k => k.sku === m.sku)) list.push({ sku: m.sku, qty: q });
    }
    p.recipe = list;
    audit(db, req, 'product.recipe', `${p.sku} · ${list.length} materials`);
    await save();
    res.json(p.recipe);
  }));
  void FULL_ROLES;
}
