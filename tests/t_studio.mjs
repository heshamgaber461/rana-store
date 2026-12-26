// B=http://localhost:8795 node tests/t_studio.mjs   (fresh copy, test passwords set)
const B = process.env.B || 'http://localhost:8795'; let n = 0, bad = 0, tok = '';
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const call = async (m, p, body, t = tok) => { const r = await fetch(B + '/api' + p, { method: m, headers: { 'content-type': 'application/json', 'x-pl-token': t }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, d: await r.json().catch(() => ({})) }; };
const login = async u => (await call('POST', '/auth/login', { username: u, password: 'Tulip-Satin-9821' }, '')).d.token;
const day = k => new Date(Date.now() + k * 864e5).toISOString().slice(0, 10);
tok = await login('admin'); ok(tok, 'login');
const first = (await call('GET', '/catalog', null, '')).d;
await call('PUT', '/admin/booking', { depositPct: 40, ride: { on: false } });
const books = async w => { const t = (await call('GET', '/admin/accounting/reports/trial')).d, r = (await call('GET', '/admin/accounting/journal')).d; const l = (Array.isArray(r) ? r : r.entries || r.rows || r.journal || []); let d = 0, c = 0; for (const j of l) for (const x of j.lines) { d += x.d || 0; c += x.c || 0; } ok(l.length > 0 && Math.abs(d - c) < 0.01, `books balance ${w} ${d} ${c}`); const m = {}; for (const j of l) for (const x of j.lines) m[x.a] = Math.round(((m[x.a] || 0) + (x.d || 0) - (x.c || 0)) * 100) / 100; void t; return m; };

// catalogue: prices, nothing private
let c = (await call('GET', '/catalog', null, '')).d;
ok(c.products.length === 48, '48 bouquets'); ok(c.products.every(p => p.price > 0 && p.nameAr && p.colors[0].images.length === 2), 'complete');
ok(!JSON.stringify(c).includes('recipe') && !c.settings.till && !c.settings.accounting && !JSON.stringify(c).includes('"hash"'), 'private data stays private');
ok(c.products.find(p => p.sku === 'W-02').category === 'engagement', 'W-02 moved');
// materials and a recipe
let r = await call('POST', '/admin/materials', { name: 'توليب أوف وايت', unit: 'فرع', cost: 10, qty: 100, min: 20 }); ok(r.s === 201, 'material'); const tul = r.d.sku;
r = await call('POST', '/admin/materials', { name: 'ستان', unit: 'متر', cost: 40, qty: 1, min: 2 }); const sat = r.d.sku;
r = await call('POST', '/admin/materials', { name: 'ستان', unit: 'متر' }); ok(r.s === 409, 'no double material');
r = await call('PUT', '/admin/products/W-01/recipe', { recipe: [{ sku: tul, qty: 30 }, { sku: sat, qty: 1.5 }] }); ok(r.s === 200, 'recipe');
r = await call('PUT', '/admin/products/W-01/recipe', { recipe: [{ sku: 'W-02-OS', qty: 1 }] }); ok(r.s === 400, 'a bouquet is not a material');
ok(!JSON.stringify((await call('GET', '/catalog', null, '')).d).includes(tul), 'recipe not public');
// website order rules
const body = (x = {}) => ({ lines: [{ sku: 'W-01-OS', qty: 1, price: 1, note: 'شريطة أوف وايت' }], customer: { name: 'منى أحمد', phone: '٠١٠٠٠٠٠٠١١١', area: 'Cairo', address: 'شارع التجربة ١٢' }, fulfilment: 'delivery', eventDate: day(30), eventType: 'wedding', payment: 'instapay', ...x });
r = await call('POST', '/orders', body({ eventDate: day(2) }), ''); ok(r.s === 409 && r.d.soon, 'too soon refused'); ok(first.booking.leadDays === 3, 'three days before');
r = await call('POST', '/orders', body({ eventDate: '' }), ''); ok(r.s === 400 && r.d.field === 'eventDate', 'date needed');
r = await call('POST', '/orders', body({ customer: { name: 'x', phone: '123' } }), ''); ok(r.s === 400 && r.d.field === 'phone', 'phone checked');
r = await call('POST', '/orders', body({ ref: 'abc' }), ''); ok(r.s === 201, 'order ' + JSON.stringify(r.d)); const o1 = r.d;
ok(o1.total === 1450 && o1.depositDue === 580, 'server price, 40%'); ok(o1.shippingTbd, 'fee to be agreed');
r = await call('POST', '/orders', body({ ref: 'abc' }), ''); ok(r.d.id === o1.id, 'double tap makes one order');
ok((await call('GET', `/orders/${o1.id}/status?k=no`, null, '')).s === 404, 'order needs its key');
r = await call('GET', `/orders/${o1.id}/status?k=${o1.key}`, null, ''); ok(r.d.depositDue === 580 && !r.d.phone && !r.d.address && !r.d.internal, 'client view');
ok((await call('POST', '/orders/track', { id: '1001', phone: '01000000111' }, '')).d.key === o1.key, 'track'); ok((await call('POST', '/orders/track', { id: o1.id, phone: '01000000112' }, '')).s === 404, 'track wrong phone');
// deposit confirms
const P = `/admin/orders/${o1.id}`;
r = await call('POST', P + '/payments', { amount: 5000, method: 'cash' }); ok(r.s === 400, 'cannot take more than the total');
r = await call('POST', P + '/payments', { amount: 580, method: 'instapay', ref: 'T1' }); ok(r.s === 201 && r.d.status === 'confirmed' && r.d.remaining === 870, 'deposit confirms ' + JSON.stringify(r.d).slice(0, 200));
let m = await books('deposit'); ok(m['2300'] === -580 && m['1140'] === 580, 'deposit held as prepayment');
// making takes materials, warns when short
r = await call('PATCH', P, { status: 'making' }); ok(r.s === 409 && r.d.short?.length === 1, 'short of satin');
r = await call('PATCH', P, { status: 'making', force: true }); ok(r.d.status === 'making' && r.d.materialsCost === 340, 'materials 30x10 + 1x40 ' + r.d.materialsCost);
let mats = (await call('GET', '/admin/materials')).d; ok(mats.find(x => x.sku === tul).onHand === 70 && mats.find(x => x.sku === sat).onHand === 0, 'store went down');
m = await books('making'); ok(m['1350'] === 340 && m['1300'] === 700, 'work in progress');
r = await call('PATCH', P, { status: 'packed' }); r = await call('PATCH', P, { status: 'out_for_delivery' }); ok(r.s === 409 && r.d.needs === 'shipping', 'fee first');
r = await call('PUT', P, { shipping: 120 }); ok(r.d.total === 1570 && r.d.remaining === 990 && r.d.depositDue === 580, 'fee added, deposit unchanged');
r = await call('PUT', P, { discount: 1500 }); ok(r.s === 409, 'total cannot go under what was paid');
await call('PATCH', P, { status: 'out_for_delivery' }); r = await call('PATCH', P, { status: 'completed' }); ok(r.s === 409 && r.d.needs === 'balance', 'balance asked');
r = await call('PATCH', P, { status: 'completed', courier: true }); ok(r.d.status === 'completed' && r.d.invoiceId, 'done ' + JSON.stringify(r.d).slice(0, 150));
m = await books('completed'); ok(!m['2300'] && m['1150'] === 990 && !m['1350'] && m['5100'] === 340 && m['4110'] === -1450 && m['4200'] === -120, 'sale booked ' + JSON.stringify(m));
r = await call('GET', `/admin/invoices/${r.d.invoiceId}`); ok(r.d.gross === 1570 && r.d.vat === 0 && r.d.due === 990, 'invoice');
// booking by the team, with a price of its own, deposit at once, pickup, balance in cash
r = await call('POST', '/admin/orders', { lines: [{ sku: 'X-00-OS', qty: 1, price: 2000, name: 'بوكيه حسب الصورة' }, { sku: 'F-08-OS', qty: 1 }], customer: { name: 'سارة', phone: '01100000222' }, fulfilment: 'pickup', eventDate: day(3), eventType: 'engagement', source: 'instagram', deposit: { amount: 1240, method: 'wallet' }, offlineId: 'OFF-AB12-0001' });
ok(r.s === 201 && r.d.status === 'confirmed' && r.d.total === 3100 && r.d.channel === 'direct', 'team booking ' + JSON.stringify(r.d).slice(0, 200)); const o2 = r.d;
r = await call('POST', '/admin/orders', { offlineId: 'OFF-AB12-0001' }); ok(r.d.id === o2.id, 'offline upload twice is one booking');
for (const s of ['making', 'packed']) r = await call('PATCH', `/admin/orders/${o2.id}`, { status: s }); r = await call('PATCH', `/admin/orders/${o2.id}`, { status: 'completed', courier: true }); ok(r.s === 409, 'pickup must be paid');
r = await call('PATCH', `/admin/orders/${o2.id}`, { status: 'completed', collect: { method: 'cash' } }); ok(r.d.status === 'completed' && r.d.remaining === 0, 'balance in cash');
m = await books('pickup'); ok(m['1101'] === 1860 && !m['2300'], 'cash drawer ' + JSON.stringify(m));
// cancel with refund, cancel keeping the deposit
const mk = async (sku, ph) => { const o = (await call('POST', '/admin/orders', { lines: [{ sku, qty: 1 }], customer: { name: 'تجربة', phone: ph }, fulfilment: 'pickup', eventDate: day(20), eventType: 'fatiha', deposit: { amount: 300, method: 'cash' } })).d; return o; };
let a = await mk('F-07-OS', '01200000333'); r = await call('PATCH', `/admin/orders/${a.id}`, { status: 'cancelled' }); ok(r.s === 409 && r.d.needs === 'deposit', 'asks about the money');
await call('PATCH', `/admin/orders/${a.id}`, { status: 'cancelled', deposit: 'refund' }); m = await books('refund'); ok(m['1101'] === 1860 && !m['2300'], 'refunded');
a = await mk('F-07-OS', '01200000333'); await call('PATCH', `/admin/orders/${a.id}`, { status: 'cancelled', deposit: 'keep' }); m = await books('keep'); ok(m['1101'] === 2160 && m['4400'] === -300, 'kept');
// stock for a cancelled order goes back
await call('POST', '/admin/stock/adjust', { sku: sat, location: 'WH', qty: 5.5, reason: 'count' });
a = (await call('POST', '/admin/orders', { lines: [{ sku: 'W-01-OS', qty: 1 }], customer: { name: 'ت', phone: '01200000444' }, fulfilment: 'pickup', eventDate: day(20) })).d; await call('PATCH', `/admin/orders/${a.id}`, { status: 'confirmed' }); r = await call('PATCH', `/admin/orders/${a.id}`, { status: 'making' }); ok(r.d.status === 'making', 'enough now');
await call('PATCH', `/admin/orders/${a.id}`, { status: 'cancelled', materialsBack: true }); mats = (await call('GET', '/admin/materials')).d; ok(mats.find(x => x.sku === tul).onHand === 70 && mats.find(x => x.sku === sat).onHand === 5.5, 'materials back');
// day limit and closed day
await call('PUT', '/admin/booking', { maxPerDay: 1, blocked: [day(40)] }); c = (await call('GET', '/catalog', null, '')).d; ok(c.booking.closed.includes(day(40)) , 'closed days public');
r = await call('POST', '/orders', body({ eventDate: day(40), customer: { name: 'م', phone: '01000000555', area: 'Giza', address: 'شارع ١٢٣' } }), ''); ok(r.s === 409 && r.d.full, 'closed day');
r = await call('POST', '/orders', body({ eventDate: day(41), customer: { name: 'م', phone: '01000000555', area: 'Giza', address: 'شارع ١٢٣' } }), ''); ok(r.s === 201, 'open day'); r = await call('POST', '/orders', body({ eventDate: day(41), customer: { name: 'م', phone: '01000000556', area: 'Giza', address: 'شارع ١٢٣' } }), ''); ok(r.s === 409, 'day is full');
await call('PUT', '/admin/booking', { maxPerDay: 0, blocked: [] });
// fees and accounts reach the shop
const st = (await call('GET', '/admin/settings')).d; await call('PUT', '/admin/settings', { deliveryZones: st.deliveryZones.map(z => (z.area === 'Giza' ? { ...z, fee: 90 } : z)) }); const till = (await call('GET', '/admin/till')).d;
await call('PUT', '/admin/till', { accounts: till.all.map(x => (x.method === 'instapay' ? { ...x, number: 'rana@instapay' } : x)) }); c = (await call('GET', '/catalog', null, '')).d;
ok(c.settings.deliveryZones.find(z => z.area === 'Giza').fee === 90 && c.settings.deliveryZones.find(z => z.area === 'Cairo').fee === null && c.settings.payTo.length === 1, 'fees and pay-to');
// quick sale takes materials; purchase raises cost; screens answer
r = await call('POST', '/admin/pos', { lines: [{ sku: 'W-01-OS', qty: 1 }], payments: [{ method: 'cash', amount: 1450 }] }); ok(r.s === 201 && r.d.invoice, 'quick sale ' + JSON.stringify(r.d).slice(0, 200)); m = await books('pos'); ok(!m['1350'], 'nothing left in progress');
const sup = (await call('POST', '/admin/suppliers', { name: 'مورد ورد' })).d, po = (await call('POST', '/admin/purchase-orders', { supplierId: sup.id, lines: [{ sku: tul, qty: 60, cost: 20 }] })).d; await call('POST', `/admin/purchase-orders/${po.id}/send`); r = await call('POST', `/admin/purchase-orders/${po.id}/receive`); ok(r.d.status === 'received', 'purchase ' + JSON.stringify(r.d).slice(0, 200)); mats = (await call('GET', '/admin/materials')).d; const t2 = mats.find(x => x.sku === tul); ok(t2.onHand === 100 && t2.cost === 16, 'average cost ' + t2.cost);
m = await books('purchase'); const val = mats.reduce((x, y) => x + y.onHand * y.cost, 0); ok(Math.abs(m['1300'] - val) < 0.01, `stock value equals the books ${m['1300']} ${val}`);
for (const p of ['summary', 'orders', 'products', 'stock', 'movements', 'customers', 'reports?days=30', 'insights?days=30', 'boxes', 'returns', 'media', 'audit', 'purchasing', 'credit', 'quotes', 'shift', 'users', 'backup', 'money', 'bills', 'accounting/overview']) { r = await call('GET', '/admin/' + p); ok(r.s === 200, `${p} ${r.s} ${JSON.stringify(r.d).slice(0, 120)}`); }
r = await call('GET', '/admin/reports?days=30'); ok(r.d.orders >= 3 && r.d.revenue > 0, 'report');
r = await call('POST', '/admin/returns', { orderId: o2.id, type: 'refund', reason: 'x', qtys: { 1: 1, 0: 0 }, refundAccount: '1101' }); ok(r.s === 201 && r.d.amount === 1100, 'refund one bouquet ' + JSON.stringify(r.d)); await books('return');
// new product and edit
r = await call('POST', '/admin/products', { name: 'Test', nameAr: 'تجربة', category: 'fatiha', price: 500, status: 'active', images: ['/images/catalog/f-01.webp'], tones: ['red'] }); ok(r.d.sku === 'F-13', 'next code ' + r.d.sku); ok((await call('GET', '/catalog', null, '')).d.products.some(p => p.sku === 'F-13'), 'on the website'); await call('PUT', '/admin/products/F-13', { price: 550, category: 'wedding' }); ok((await call('GET', '/catalog', null, '')).d.products.find(p => p.sku === 'F-13').price === 550, 'edited');
// roles
const mona = await login('mona'), hoda = await login('hoda'); ok((await call('GET', '/admin/accounting/journal', null, mona)).s === 403 && (await call('PUT', '/admin/settings', { lowStock: 1 }, mona)).s === 403, 'sales cannot open the books'); ok((await call('GET', '/admin/orders', null, mona)).s === 200 && (await call('GET', '/admin/materials', null, hoda)).s === 200, 'roles open their screens'); ok(!(await call('GET', '/admin/settings', null, mona)).d.telegram, 'sales see only booking rules'); ok((await call('GET', '/admin/orders', null, 'x')).s === 401, 'needs sign in');
// full payment and Uber / inDrive are the rules on a fresh copy
const FULL = (x = {}) => ({ lines: [{ sku: 'W-01-OS', qty: 1 }], customer: { name: 'سارة', phone: '01000000999', area: 'Cairo', address: 'شارع ٩، المعادي' }, fulfilment: 'delivery', eventDate: day(30), eventType: 'wedding', payment: 'instapay', ...x });
{
  const c = first; await call('PUT', '/admin/booking', { depositPct: 100, maxPerDay: 0, ride: { on: true } });
  ok(c.booking.depositPct === 100 && c.settings.payTo.length === 1 && c.settings.payTo[0].number === '01110355674', 'InstaPay only, paid in full');
  ok(c.settings.ride.on && c.settings.ride.points.length === 2 && c.settings.pages.filter(p => p.guide).length === 5 && c.settings.pages.find(p => p.id === 'delivery').blocks.some(b => b.type === 'ride'), 'two places, five guides');
  let r = await call('POST', '/orders', FULL({ ride: { from: 'suez', lat: 29.97, lng: 32.53, low: 1, place: 'السويس' } }), ''); ok(r.s === 201 && r.d.total === 1450 && r.d.depositDue === 1450 && !r.d.shippingTbd, 'all paid at booking, the ride is not added');
  let v = (await call('GET', `/orders/${r.d.id}/status?k=${r.d.key}`, null, '')).d; ok(v.ride.from === 'suez' && v.ride.low >= 50 && v.ride.high > v.ride.low && v.ride.lat === undefined, 'ride worked out by the server ' + JSON.stringify(v.ride));
  r = await call('POST', `/admin/orders/${r.d.id}/payments`, { amount: 1450, method: 'instapay' }); ok(r.d.status === 'confirmed' && r.d.remaining === 0, 'full payment confirms');
  r = await call('POST', '/admin/orders', FULL({ fulfilment: 'pickup', ride: { from: 'nowhere' }, customer: { name: 'سارة', phone: '01000000999' } })); ok(r.s === 201 && r.d.total === 1450, 'pickup with an unknown place falls back ' + JSON.stringify(r.d));
  r = await call('POST', '/ride', { lat: 30.05, lng: 31.24 }, ''); ok(r.s === 200 && r.d.from[0].km < 45 && r.d.from[1].km > 120 && r.d.from[1].low > r.d.from[0].low, 'price from both places ' + JSON.stringify(r.d.from));
  ok((await call('POST', '/ride', { lat: 51, lng: 0 }, '')).s === 404 && (await call('POST', '/ride', {}, '')).s === 400, 'outside Egypt, nothing written');
  r = await call('PUT', '/admin/booking', { ride: { perKm: 6, min: -4 } }); ok(r.d.ride.perKm === 6 && r.d.ride.min === 0 && r.d.ride.points.length === 2, 'the owner sets the rates');
  r = await call('PUT', '/admin/settings', { tracking: { gtm: 'GTM-ABC1234' } }); ok(r.s === 200, 'tag manager'); ok((await call('PUT', '/admin/settings', { tracking: { gtm: 'x' } })).s === 400, 'bad tag manager id');
}
console.log(bad ? `${bad} of ${n} FAILED` : `ALL OK STUDIO (${n})`);
