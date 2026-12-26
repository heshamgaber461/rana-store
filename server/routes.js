import { LOCATIONS, ROLES, ROLE_ACCESS, FULL_ROLES, HOME_BLOCKS } from './model.js';
import { mountMirror } from './mirror.js';
import { mountRide } from './ride.js';
import { hashPassword, checkPassword, publicUser, randomHex, tokenHash, passwordProblem, tooMany, clearLimit, newRecovery, checkRecovery, newMailCode, plainCode } from './auth.js';
import { sendMail, isEmail } from './mail.js';
import { createCheckout, verifyProcessed, verifyResponse, PAYMOB_DEFAULTS } from './paymob.js';
import { ensureAccounting, invoiceOrder, creditNote, billFromPO, stockDifference, stockRevalue, cardPaid, cardRefunded, AccountingError } from './accounting.js';
import { mountAccounting } from './accounting-routes.js';
import { mountBouquets, bookingInfo } from './bouquets.js';
import { assignBarcodes } from './barcode.js';
import { mountTill, ensureTill, openShiftOf, FIRST_ACCOUNTS } from './till.js';

export function mountRoutes(app, { getDb, resetDb, save, saveAsset, assetExists = () => false, environment = 'local', openMail, ai, after = fn => fn() }) {
  const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const OPEN = ['new', 'confirmed', 'making', 'packed', 'out_for_delivery'];
  const DONE = ['completed'];

  // Every visitor gets a fair number of calls a minute; a script hammering the API is slowed down.
  const ipOf = req => String(req.ip || req.socket?.remoteAddress || 'local');
  app.use('/api', (req, res, next) => {
    if (req.path.startsWith('/payments/paymob/')) return next();
    const wait = tooMany(`api:${ipOf(req)}`, 600, 60 * 1000);
    if (wait) { res.set('Retry-After', String(wait)); return res.status(429).json({ error: 'Too many requests. Please wait a moment.' }); }
    next();
  });
  const clip = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
  // ---- delivery by area, promo codes, alerts and server-side Meta events ----
  const zoneFee = (db, area) => {
    const z = (db.settings.deliveryZones || []).find(x => x.area === area);
    return z && z.fee != null && z.fee !== '' ? Number(z.fee) : null;   // no fee yet: it is agreed with the client
  };
  const promoFor = (db, code, subtotal, fulfilment = 'delivery') => {
    const c = String(code || '').trim().toUpperCase();
    if (!c) return { error: '' };
    const p = (db.settings.promos || []).find(x => x.code === c);
    const now = Date.now();
    if (!p || p.active === false) return { error: 'This code is not valid.' };
    if (p.ends && now > new Date(`${p.ends}T23:59:59+02:00`).getTime()) return { error: 'This code has ended.' };
    if (p.starts && now < new Date(`${p.starts}T00:00:00+02:00`).getTime()) return { error: 'This code is not active yet.' };
    if (p.maxUses && (p.used || 0) >= p.maxUses) return { error: 'This code has been fully used.' };
    if (p.minSubtotal && subtotal < p.minSubtotal) return { error: `This code needs a subtotal of EGP ${Number(p.minSubtotal).toLocaleString('en-US')} or more.` };
    if (p.type === 'delivery' && fulfilment !== 'delivery') return { error: 'This code gives free delivery, and this order is for pickup.' };
    const discount = p.type === 'percent' ? Math.round(subtotal * Math.min(90, Math.max(1, Number(p.value))) / 100) : p.type === 'amount' ? Math.min(subtotal, Math.round(Number(p.value))) : 0;
    return { code: c, discount, freeDelivery: p.type === 'delivery', label: p.type === 'percent' ? `${p.value}% off` : p.type === 'amount' ? `EGP ${p.value} off` : 'Free delivery' };
  };
  const sha = async v => [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(v).trim().toLowerCase())))].map(b => b.toString(16).padStart(2, '0')).join('');
  async function metaPurchase(db, req, order, browser = {}) {
    const pixel = db.settings.tracking?.metaPixel, token = db.secrets?.meta?.capiToken;
    if (!pixel || !token) return;
    const phone = String(order.phone || '').replace(/^0/, '20');
    const user = { ph: [await sha(phone)], country: [await sha('eg')], external_id: [await sha(order.customerId)], client_ip_address: ipOf(req), client_user_agent: String(req.get('user-agent') || '').slice(0, 400) };
    if (order.email) user.em = [await sha(order.email)];
    const first = String(order.customer || '').split(/\s+/)[0]; if (first) user.fn = [await sha(first)];
    if (/^fb\.1\.\d+\.\d+$/.test(browser.fbp || '')) user.fbp = browser.fbp;
    if (/^fb\.1\.\d+\./.test(browser.fbc || '')) user.fbc = String(browser.fbc).slice(0, 300);
    const body = { data: [{ event_name: 'Purchase', event_time: Math.floor(Date.now() / 1000), event_id: order.id, action_source: 'website',
      event_source_url: String(req.get('referer') || '').slice(0, 500) || undefined, user_data: user,
      custom_data: { currency: 'EGP', value: order.total, content_type: 'product', content_ids: order.lines.map(l => l.sku), num_items: order.lines.reduce((a, l) => a + l.qty, 0), order_id: order.id } }] };
    if (db.settings.tracking?.metaTestCode) body.test_event_code = db.settings.tracking.metaTestCode;
    try {
      const r = await fetch(`https://graph.facebook.com/v21.0/${pixel}/events?access_token=${encodeURIComponent(token)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(6000) });
      const out = await r.json().catch(() => ({}));
      order.capi = r.ok ? 'sent' : `failed: ${out.error?.message || r.status}`.slice(0, 200);
    } catch (e) { order.capi = `failed: ${e.message}`.slice(0, 200); }
    await save();
  }
  async function alertNewOrder(db, order) {
    const t = db.secrets?.telegram;
    if (!t?.botToken || !t?.chatId) return;
    const lines = order.lines.map(l => `• ${l.nameAr || l.name} (${l.productSku}) × ${l.qty}`).join('\n');
    const text = `أوردر جديد ${order.id} · ${order.total.toLocaleString('en-US')} ج.م\n${order.customer} · ${order.phone}\nالمناسبة ${order.eventDate} · ${order.fulfilment === 'pickup' ? 'استلام' : `توصيل ${order.area}`}\nالمطلوب دفعه ${order.depositDue.toLocaleString('en-US')} ج.م\n${lines}`;
    try { await fetch(`https://api.telegram.org/bot${t.botToken}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: t.chatId, text }), signal: AbortSignal.timeout(6000) }); } catch { /* the OS alert still shows */ }
  }

  const egMobile = v => {
    const d = String(v || '').replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g, '').replace(/^0020|^20(?=1)/, '0');
    return /^01[0125]\d{8}$/.test(d) ? d : '';
  };

  const day = 86400000;

  // Fast lookups by code for big lists (hundreds of products, thousands of stock rows),
  // rebuilt when a list changes size or is replaced.
  const _ix = new WeakMap();
  function index(list, key) {
    let per = _ix.get(list); if (!per) _ix.set(list, per = {});
    let e = per[key];
    if (!e || e.n !== list.length) {
      const one = new Map(), many = new Map();
      for (const x of list) { const k = x?.[key]; if (!one.has(k)) one.set(k, x); let a = many.get(k); if (!a) many.set(k, a = []); a.push(x); }
      e = per[key] = { n: list.length, one, many };
    }
    return e;
  }
  const by = (list, key, v) => index(list, key).one.get(v);
  const all = (list, key, v) => (index(list, key).many.get(v) || []).slice();

  function stockIndex(db) {
    const m = new Map();
    for (const s of db.stock) m.set(`${s.sku}@${s.location}`, s);
    return m;
  }
  function row(db, sku, location) {
    let r = db.stock.find(s => s.sku === sku && s.location === location);
    if (!r) { r = { sku, location, onHand: 0, reserved: 0 }; db.stock.push(r); }
    return r;
  }
  // A bouquet is made for the order, so it never runs out; materials are counted.
  const madeToOrder = (db, sku) => { const v = by(db.variants, 'sku', sku); return !!v && !by(db.products, 'sku', v.productSku)?.isMaterial; };
  function available(db, sku) {
    if (madeToOrder(db, sku)) return 999;
    return all(db.stock, 'sku', sku).reduce((a, s) => a + Math.max(0, s.onHand - s.reserved), 0);
  }
  function audit(db, req, action, detail) {
    db.audit.unshift({ at: new Date().toISOString(), user: req.user?.name || 'storefront', userId: req.user?.id, action, detail });
    db.audit = db.audit.slice(0, 3000);
  }
  function move(db, req, type, sku, location, qty, ref) {
    // Counted or adjusted stock changes the value of stock in the accounts.
    if (type === 'adjustment' || type === 'count') { ensureAccounting(db); stockDifference(db, sku, qty, ref, req.user?.name || 'system'); }
    db.movements.unshift({ id: `MV-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, at: new Date().toISOString(), type, sku, location, qty, ref, by: req.user?.name || 'system' });
  }
  function nextId(list, prefix, start) {
    const n = list.map(x => Number(String(x.id).split('-')[1])).filter(Number.isFinite);
    return `${prefix}-${(n.length ? Math.max(...n) : start - 1) + 1}`;
  }

  // ---------------------------------------------------------------- Storefront
  app.get('/api/health', (_req, res) => res.json({ ok: true, environment, live: environment !== 'local' }));

  app.get('/api/catalog', wrap(async (_req, res) => {
    const db = await getDb();
    const sellable = p => p.status === 'active' && p.colors.length && db.variants.some(v => v.productSku === p.sku);
    const products = db.products.filter(sellable).sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)).map(p => {
      const variants = all(db.variants, 'productSku', p.sku).map(v => ({
        sku: v.sku, color: v.color, size: v.size,
        available: available(db, v.sku),
      }));
      const sold = db.orders.filter(o => DONE.includes(o.status)).reduce((a, o) => a + o.lines.filter(l => l.productSku === p.sku).length, 0);
      const { cost, recipe, updatedBy, ...pub } = p; // costs and recipes stay in the OS
      return { ...pub, variants, popularity: sold };
    });
    const { promos, feedExclude, accounting, till, booking, tax, ...publicSettings } = db.settings; // promo codes and the books stay private
    // Accounts the client sends the deposit to: only the ones with a number, and only what she needs.
    const payTo = (till?.accounts || FIRST_ACCOUNTS).filter(a => a.active !== false && a.number && ['instapay', 'wallet'].includes(a.method)).map(a => ({ method: a.method, name: a.name, nameAr: a.nameAr || a.name, number: a.number }));
    res.json({ products, settings: { ...publicSettings, payTo, hasPromos: (promos || []).some(x => x.active !== false) }, booking: bookingInfo(db), locations: LOCATIONS });
  }));

  // Product feed for Meta and TikTok catalog ads: one row per colour and size, refreshed on every request.
  app.get(['/api/feed/meta.csv', '/api/feed/catalog.csv'], wrap(async (req, res) => {
    const db = await getDb();
    const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0];
    const base = `${proto}://${req.get('host')}`;
    const esc = v => { const t = String(v ?? '').replace(/\s+/g, ' ').trim(); return /[",]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const img = src => { const jpg = String(src || '').replace(/\.webp$/, '.feed.jpg'); return base + encodeURI(assetExists(jpg) ? jpg : src); };
    const head = ['id', 'item_group_id', 'title', 'description', 'availability', 'condition', 'price', 'link', 'image_link', 'additional_image_link', 'brand', 'color', 'size', 'gender', 'age_group', 'google_product_category', 'product_type'];
    const out = [head.join(',')];
    const GPC = {}; // Google product category: flowers (2899)
    // Settings > feedExclude: styles kept out of catalog ads (for example photos that show another brand's name).
    const skip = new Set(db.settings.feedExclude || []);
    for (const p of db.products.filter(x => x.status === 'active' && !skip.has(x.slug))) {
      for (const v of all(db.variants, 'productSku', p.sku)) {
        const c = p.colors.find(x => x.code === v.color); if (!c) continue;
        const n = available(db, v.sku);
        const pics = (c.images?.length ? c.images : p.images || []);
        out.push([v.sku, p.sku, `${p.name} – ${p.line}`.slice(0, 150), [p.line, p.material, p.spec, 'Handmade to order, delivered anywhere in Egypt'].filter(Boolean).map(x => String(x).trim().replace(/\.?$/, '.')).join(' ').slice(0, 1000), n > 0 ? 'in stock' : 'out of stock', 'new', `${Number(p.price).toFixed(2)} EGP`, `${base}/products/${p.slug}?c=${c.code}`, img(pics[0]), pics.slice(1, 6).map(img).join(','), 'Rana Gaber', c.name, v.size === 'OS' ? 'One size' : v.size, 'unisex', 'adult', GPC[p.category] || 2899, p.category].map(esc).join(','));
      }
    }
    res.set('content-type', 'text/csv; charset=utf-8').set('cache-control', 'public, max-age=900').send(out.join('\n'));
  }));

  // Checks a promo code for the bag the shopper has now (the order checks it again).
  app.post('/api/promo', wrap(async (req, res) => {
    const wait = tooMany(`promo:${ipOf(req)}`, 30, 10 * 60 * 1000);
    if (wait) return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
    const db = await getDb();
    const r = promoFor(db, clip(req.body?.code, 30), Math.max(0, Number(req.body?.subtotal) || 0), req.body?.fulfilment === 'pickup' ? 'pickup' : 'delivery');
    if (r.error || !r.code) return res.status(400).json({ error: r.error || 'Please type a code.' });
    res.json(r);
  }));

  // Sign-up list from the website (mobile numbers that agreed to hear about new arrivals).
  app.post('/api/subscribe', wrap(async (req, res) => {
    const wait = tooMany(`sub:${ipOf(req)}`, 10, 60 * 60 * 1000);
    if (wait) return res.status(429).json({ error: 'Too many tries. Please try later.' });
    const db = await getDb();
    const phone = egMobile(req.body?.phone);
    if (!phone) return res.status(400).json({ error: 'Please enter an Egyptian mobile number, like 010 1234 5678.' });
    db.subscribers ||= [];
    if (!db.subscribers.some(x => x.phone === phone)) {
      db.subscribers.push({ phone, at: new Date().toISOString(), source: clip(req.body?.source || 'website', 30), consent: true });
      await save();
    }
    res.json({ ok: true });
  }));

  // Card payment of the deposit on Paymob's page. Returns a note for the client when it cannot start.
  async function startCard(db, req, order) {
    const card = db.settings.payments?.card || {};
    if (!card.connected) return 'Card payment is not connected yet. We will contact you to arrange the payment.';
    try {
      const site = (card.siteUrl || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
      const pay = await createCheckout({ config: card, secrets: db.secrets?.paymob, order: { ...order, lines: [{ name: `Order ${order.id}`, color: '', size: 'OS', price: order.depositDue, qty: 1, sku: order.id }], shipping: 0, discount: 0, installation: 0, total: order.depositDue }, siteUrl: site });
      order.paymentStatus = 'awaiting';
      order.paymob = { intentionId: pay.intentionId, reference: pay.reference, checkoutUrl: pay.checkoutUrl };
      return '';
    } catch (e) {
      order.paymentStatus = 'not_started';
      audit(db, req, 'payment.start_failed', `${order.id} · ${e.message}`);
      return 'The card page could not open. Your order is saved and we will contact you to arrange the payment.';
    }
  }

  // Paymob server-to-server callback (Transaction Processed).
  const orderForTxn = (db, ref) => db.orders.find(o => o.paymob?.reference === ref) || db.orders.find(o => ref && String(ref).startsWith(`${o.id}-`));
  function applyTxn(db, req, order, t) {
    if (!order) return;
    const paid = t.success === true || t.success === 'true';
    const pending = t.pending === true || t.pending === 'true';
    const refunded = t.is_refunded === true || t.is_refunded === 'true';
    const before = order.paymentStatus;
    order.paymentStatus = refunded ? 'refunded' : paid ? 'paid' : pending ? 'awaiting' : 'failed';
    order.paymob = { ...(order.paymob || {}), transactionId: t.id, lastUpdate: new Date().toISOString() };
    if (before !== order.paymentStatus) {
      ensureAccounting(db);
      if (order.paymentStatus === 'paid') cardPaid(db, order);
      if (order.paymentStatus === 'refunded') cardRefunded(db, order);
      order.history.push({ at: new Date().toISOString(), status: order.status, by: 'Paymob', note: `Card payment ${order.paymentStatus}` });
      audit(db, req, `payment.${order.paymentStatus}`, `${order.id} · Paymob ${t.id}`);
    }
  }
  app.post('/api/payments/paymob/webhook', wrap(async (req, res) => {
    const db = await getDb();
    const secret = db.secrets?.paymob?.hmacSecret;
    if (!secret || !(await verifyProcessed(req.body, req.query.hmac, secret))) return res.status(401).json({ error: 'Bad signature' });
    const t = req.body.obj || {};
    applyTxn(db, req, orderForTxn(db, t.order?.merchant_order_id), t);
    await save();
    res.json({ ok: true });
  }));
  // Paymob sends the shopper back here after paying.
  app.get('/api/payments/paymob/return', wrap(async (req, res) => {
    const db = await getDb();
    const secret = db.secrets?.paymob?.hmacSecret;
    const ok = secret && (await verifyResponse(req.query, secret));
    const order = orderForTxn(db, req.query.merchant_order_id);
    if (ok && order) { applyTxn(db, req, order, req.query); await save(); }
    const lang = req.query.lang === 'ar' ? '/ar' : '';
    if (res.redirect) return res.redirect(`${lang}/order/${order?.id || 'unknown'}?paid=${ok && order?.paymentStatus === 'paid' ? 1 : 0}${order?.key ? `&k=${order.key}` : ''}`);
    res.json({ id: order?.id, paid: order?.paymentStatus === 'paid' });
  }));

  // ---------------------------------------------------------------- Rana Gaber OS
  const SESSION_DAYS = 7;            // a sign-in lasts at most a week
  const IDLE_HOURS = 12;             // and ends after 12 hours without use
  const tokenOf = req => req.get('x-pl-token') || '';
  async function sessionKey(req) { const t = tokenOf(req); return /^[a-f0-9]{48}$/.test(t) ? tokenHash(t) : ''; }
  async function sessionUser(req) {
    const db = await getDb();
    const key = await sessionKey(req);
    const s = key && db.sessions[key];
    const now = Date.now();
    if (!s || new Date(s.expires) < now || now - new Date(s.seen || s.created) > IDLE_HOURS * 3600e3) return null;
    const u = db.users.find(x => x.id === s.userId && x.active);
    if (!u) return null;
    if (now - new Date(s.seen || s.created) > 5 * 60e3) { s.seen = new Date(now).toISOString(); save(); }
    req.sessionKey = key;
    return u;
  }
  const dropSessions = (db, userId, keep = '') => { for (const [k, v] of Object.entries(db.sessions)) if (v.userId === userId && k !== keep) delete db.sessions[k]; };

  // What each screen calls: full access, and read-only extras it needs.
  const PATHS = {
    stock: ['stock', 'movements', 'locations', 'barcodes'], labels: ['barcodes'], pos: ['pos', 'till'], shift: ['shift'], quotes: ['quotes'], credit: ['credit'], boxes: ['boxes'], insights: ['insights'], orders: ['orders'], materials: ['materials'], returns: ['returns'], customers: ['customers', 'clients'],
    today: ['summary', 'alerts'], invoices: ['invoices'], accounting: ['accounting', 'bills'], money: ['money'], purchasing: ['purchasing', 'suppliers', 'purchase-orders', 'bills'], reports: ['reports'],
  };
  const READS = {
    labels: ['stock', 'locations'], pos: ['stock', 'customers', 'invoices', 'locations', 'shift', 'quotes'], quotes: ['invoices'], credit: ['till', 'invoices', 'clients'], shift: ['till'], orders: ['invoices', 'stock', 'till', 'settings'], calendar: ['orders'], materials: ['stock'], returns: ['orders', 'invoices'], customers: ['orders'],
    today: ['stock'], purchasing: ['stock', 'reports', 'accounting', 'money'], money: ['accounting', 'suppliers', 'purchasing', 'customers', 'bills'], invoices: ['orders'],
    accounting: ['money', 'purchasing', 'suppliers', 'customers', 'invoices'],
  };
  // Every /api/admin call needs a signed-in user.
  app.use('/api/admin', wrap(async (req, res, next) => {
    const u = await sessionUser(req);
    if (!u) return res.status(401).json({ error: 'Please sign in again.', signin: true });
    req.user = u;
    // Other accounts reach only the screens their role opens (and the data those screens read).
    if (!FULL_ROLES.includes(u.role)) {
      const p = (req.path.replace(/^\/api\/admin/, '') || req.path).split('/')[1] || '';
      const mods = ROLE_ACCESS[u.role] || [];
      const reads = req.method === 'GET';
      const ok = mods.some(m => (PATHS[m] || []).includes(p) || (reads && (READS[m] || []).includes(p)));
      if (!ok) return res.status(403).json({ error: 'Your account does not open this screen.' });
    }
    next();
  }));
  const ownerOnly = (req, res) => {
    if (FULL_ROLES.includes(req.user.role)) return false;
    res.status(403).json({ error: 'Only an owner or developer account can do this.' });
    return true;
  };
  // Owners, developers and the accountant keep the books.
  const booksOnly = (req, res) => {
    if (FULL_ROLES.includes(req.user.role) || req.user.role === 'accountant') return false;
    res.status(403).json({ error: 'Only an owner or the accountant can do this.' });
    return true;
  };
  mountTill(app, { wrap, getDb, save, audit: (...x) => audit(...x), move: (...x) => move(...x), row: (...x) => row(...x), nextId: (...x) => nextId(...x), clip, ownerOnly });
  mountMirror(app, { wrap, getDb, tooMany, ipOf, ai });
  mountRide(app, { wrap, getDb, tooMany, ipOf });
  mountBouquets(app, { wrap, getDb, save, after, clip, egMobile, tooMany, ipOf, promoFor, zoneFee, randomHex, startCard, by, assignBarcodes, ownerOnly, audit: (...a) => audit(...a), move: (...a) => move(...a), row: (...a) => row(...a), nextId: (...a) => nextId(...a), alertNewOrder, metaPurchase });
  mountAccounting(app, { wrap, getDb, save, audit: (...a) => audit(...a), ownerOnly: booksOnly });

  app.post('/api/auth/login', wrap(async (req, res) => {
    const db = await getDb();
    const username = String(req.body?.username || '').trim().toLowerCase().slice(0, 120);
    // Five wrong tries lock that username for 15 minutes; 30 tries from one address lock the address.
    const waitIp = tooMany(`login-ip:${ipOf(req)}`, 30, 15 * 60 * 1000);
    const locked = tooMany(`login-user:${username}`, 5, 15 * 60 * 1000);
    if (waitIp || locked) {
      audit(db, req, 'user.sign_in_blocked', `${username || '-'} · ${ipOf(req)}`); await save();
      return res.status(429).json({ error: `Too many tries. Please wait ${Math.ceil((waitIp || locked) / 60)} minutes and try again.` });
    }
    const u = byLogin(db, username);   // the username or the email
    if (!u || !u.active || !(await checkPassword(u, req.body?.password))) {
      audit(db, req, 'user.sign_in_failed', `${username || '-'} · ${ipOf(req)}`); await save();
      return res.status(401).json({ error: 'Wrong username or password.' });
    }
    clearLimit(`login-user:${username}`);
    const token = randomHex(24);
    const now = Date.now();
    for (const [k, v] of Object.entries(db.sessions)) if (new Date(v.expires) < new Date(now) || !/^[a-f0-9]{64}$/.test(k)) delete db.sessions[k];
    db.sessions[await tokenHash(token)] = { userId: u.id, created: new Date(now).toISOString(), seen: new Date(now).toISOString(), expires: new Date(now + SESSION_DAYS * day).toISOString(), ip: ipOf(req), agent: clip(req.get('user-agent'), 120) };
    u.lastLogin = new Date(now).toISOString();
    req.user = u;
    audit(db, req, 'user.signed_in', u.username);
    await save();
    res.json({ token, user: publicUser(u), access: ROLE_ACCESS[u.role] || [], roles: ROLES });
  }));
  app.get('/api/auth/me', wrap(async (req, res) => {
    const u = await sessionUser(req);
    if (!u) return res.status(401).json({ error: 'Please sign in again.', signin: true });
    res.json({ user: publicUser(u), access: ROLE_ACCESS[u.role] || [], roles: ROLES });
  }));
  app.post('/api/auth/logout', wrap(async (req, res) => {
    const db = await getDb();
    const key = await sessionKey(req);
    if (key) delete db.sessions[key];
    await save();
    res.json({ ok: true });
  }));
  app.post('/api/auth/password', wrap(async (req, res) => {
    const db = await getDb();
    const u = await sessionUser(req);
    if (!u) return res.status(401).json({ error: 'Please sign in again.', signin: true });
    const { current, next } = req.body || {};
    if (!(await checkPassword(u, current))) return res.status(400).json({ error: 'Your current password is not right.' });
    const bad = passwordProblem(next);
    if (bad) return res.status(400).json({ error: bad });
    Object.assign(u, await hashPassword(String(next)), { mustChange: false });
    dropSessions(db, u.id, req.sessionKey);   // signs this account out everywhere else
    req.user = u;
    audit(db, req, 'user.password_changed', u.username);
    await save();
    res.json({ user: publicUser(u) });
  }));

  // Email through the shop's own Gmail (Settings > Email). Says what went wrong in plain words.
  const mailer = db => {
    const { user, pass } = db.secrets.mail;
    return async (to, subject, text) => { try { await sendMail(openMail, { user, pass, to, fromName: 'Rana Gaber', subject, text }); } catch (e) {
      e.publicMessage = e.smtp === 535 || e.smtp === 534 ? 'Gmail did not accept the address or the app password. Check them in Settings.' : 'The email could not be sent. Please try again.';
      throw e;
    } };
  };
  const byLogin = (db, v) => {
    const s = String(v || '').trim().toLowerCase().slice(0, 120);
    if (!s) return null;
    const exact = db.users.find(x => x.username === s);
    if (exact) return exact;
    const same = s.includes('@') ? db.users.filter(x => x.email === s && x.active) : [];
    return same.length === 1 ? same[0] : null;
  };
  // Forgot your password, by email: a code that works once, for 15 minutes.
  app.post('/api/auth/forgot', wrap(async (req, res) => {
    const db = await getDb();
    const login = String(req.body?.username || '').trim().toLowerCase().slice(0, 120);
    const wait = tooMany(`forgot-ip:${ipOf(req)}`, 10, 15 * 60 * 1000);
    if (wait) return res.status(429).json({ error: `Too many tries. Please wait ${Math.ceil(wait / 60)} minutes and try again.` });
    if (!db.secrets?.mail?.pass) return res.status(400).json({ error: 'Email is not set up yet. Use your recovery code.' });
    const u = byLogin(db, login), t = Date.now(), old = u?.mailCode;
    const sent = (old?.sent || []).filter(x => t - x < day);
    // One a minute and eight a day for each account.
    if (u?.active && u.email && sent.length < 8 && !(sent.length && t - sent.at(-1) < 60 * 1000)) {
      const { code, hash } = await newMailCode();
      const to = u.email, name = u.username;
      u.mailCode = { hash, until: t + 15 * 60 * 1000, tries: 0, sent: [...sent, t] };
      audit(db, req, 'user.reset_code_sent', name);
      const send = mailer(db);
      await save();
      try { await after(() => send(to, `كود تغيير كلمة السر · Password code`, `كود تغيير كلمة السر لحساب ${name}:\n\n${code}\n\nالكود شغال 15 دقيقة ولمرة واحدة. لو مش إنت اللي طلبته، تجاهل الرسالة ومتديش الكود لحد.\n\nYour code to set a new password for ${name} is above. It works once, for 15 minutes. If you did not ask for it, ignore this email and do not share the code.\n\nRana Gaber`)); }
      catch (e) { return res.status(502).json({ error: e.publicMessage }); }
    }
    res.json({ ok: true });
  }));
  // Set a new password with the emailed code or with the recovery code. Each works once.
  app.post('/api/auth/reset', wrap(async (req, res) => {
    const db = await getDb();
    const login = String(req.body?.username || '').trim().toLowerCase().slice(0, 120);
    const wait = tooMany(`reset-ip:${ipOf(req)}`, 15, 15 * 60 * 1000) || tooMany(`reset-user:${login}`, 8, 15 * 60 * 1000);
    if (wait) return res.status(429).json({ error: `Too many tries. Please wait ${Math.ceil(wait / 60)} minutes and try again.` });
    const u = byLogin(db, login), m = u?.mailCode;
    const live = m?.hash && m.until > Date.now() && m.tries < 5;
    const byRecovery = !!u?.active && await checkRecovery(u, req.body?.code);
    const byMail = !byRecovery && !!u?.active && live && (await tokenHash(plainCode(req.body?.code))) === m.hash;
    if (!byRecovery && !byMail) {
      if (live) u.mailCode = { ...m, tries: m.tries + 1 };
      audit(db, req, 'user.reset_failed', `${login || '-'} · ${ipOf(req)}`); await save();
      return res.status(400).json({ error: 'The username or code is not right, or the code has expired.' });
    }
    const bad = passwordProblem(req.body?.next);
    if (bad) return res.status(400).json({ error: bad });
    Object.assign(u, await hashPassword(String(req.body.next)), { mustChange: false });
    if (m) u.mailCode = { sent: m.sent || [] };
    let code = '';
    if (byRecovery) { const n = await newRecovery(); code = n.code; u.recovery = n.recovery; }
    dropSessions(db, u.id);
    clearLimit(`login-user:${u.username}`); clearLimit(`reset-user:${login}`);
    req.user = u;
    audit(db, req, 'user.password_reset', `${u.username} · ${byMail ? 'email' : 'recovery code'}`);
    await save();
    res.json({ ok: true, code, username: u.username });
  }));
  // A new recovery code for my own account; the one before it stops working.
  app.post('/api/auth/recovery', wrap(async (req, res) => {
    const db = await getDb();
    const u = await sessionUser(req);
    if (!u) return res.status(401).json({ error: 'Please sign in again.', signin: true });
    const wait = tooMany(`recovery:${u.id}`, 8, 15 * 60 * 1000);
    if (wait) return res.status(429).json({ error: `Too many tries. Please wait ${Math.ceil(wait / 60)} minutes and try again.` });
    if (!(await checkPassword(u, req.body?.current))) return res.status(400).json({ error: 'Your current password is not right.' });
    const { code, recovery } = await newRecovery();
    u.recovery = recovery;
    req.user = u;
    audit(db, req, 'user.recovery_code', u.username);
    await save();
    res.json({ code, user: publicUser(u) });
  }));

  // Team
  app.get('/api/admin/users', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    res.json({ users: (await getDb()).users.map(publicUser), roles: ROLES, access: ROLE_ACCESS });
  }));
  app.post('/api/admin/users', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const { name, role, password } = req.body || {};
    if (!/^[a-z0-9._@+-]{3,60}$/.test(username)) return res.status(400).json({ error: 'Username or email: 3 to 60 letters, numbers, dots, dashes or @, no spaces.' });
    if (role === 'developer' && req.user.role !== 'developer') return res.status(403).json({ error: 'Only a developer can add another developer.' });
    if (db.users.some(x => x.username === username)) return res.status(409).json({ error: 'That username is taken.' });
    const email = String(req.body?.email || (isEmail(username) ? username : '')).trim().toLowerCase();
    if (email && !isEmail(email)) return res.status(400).json({ error: 'That email address does not look right.' });
    if (!String(name || '').trim()) return res.status(400).json({ error: 'Add the person\'s name.' });
    if (!ROLES[role]) return res.status(400).json({ error: 'Choose a role.' });
    if (passwordProblem(password)) return res.status(400).json({ error: `Password: ${passwordProblem(password).toLowerCase()}` });
    const u = { id: nextId(db.users, 'U', 1001), username, name: String(name).trim(), email, role, active: true, mustChange: true, createdAt: new Date().toISOString(), ...(await hashPassword(String(password))) };
    db.users.push(u);
    audit(db, req, 'user.created', `${u.username} · ${ROLES[role]}`);
    await save();
    res.status(201).json(publicUser(u));
  }));
  app.put('/api/admin/users/:id', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb();
    const u = db.users.find(x => x.id === req.params.id);
    if (!u) return res.status(404).json({ error: 'Not found' });
    const b = req.body || {};
    if ((u.role === 'developer' || b.role === 'developer') && req.user.role !== 'developer') return res.status(403).json({ error: 'Only a developer can change a developer account.' });
    const full = db.users.filter(x => FULL_ROLES.includes(x.role) && x.active);
    const losingFull = FULL_ROLES.includes(u.role) && ((b.role && !FULL_ROLES.includes(b.role)) || b.active === false);
    if (losingFull && full.length === 1) return res.status(400).json({ error: 'Keep at least one active owner or developer account.' });
    if (b.email !== undefined) {
      const email = String(b.email || '').trim().toLowerCase();
      if (email && !isEmail(email)) return res.status(400).json({ error: 'That email address does not look right.' });
      if (email !== (u.email || '')) { u.email = email; delete u.mailCode; audit(db, req, 'user.email_changed', u.username); }
    }
    if (b.name !== undefined) u.name = String(b.name).trim() || u.name;
    if (b.role !== undefined && ROLES[b.role] && b.role !== u.role) { u.role = b.role; dropSessions(db, u.id); }
    if (b.active !== undefined) {
      u.active = !!b.active;
      if (!u.active) dropSessions(db, u.id);
    }
    if (b.password) {
      if (passwordProblem(b.password)) return res.status(400).json({ error: `Password: ${passwordProblem(b.password).toLowerCase()}` });
      Object.assign(u, await hashPassword(String(b.password)), { mustChange: true });
      delete u.recovery; delete u.mailCode;
      dropSessions(db, u.id);
    }
    audit(db, req, 'user.updated', `${u.username}${b.password ? ' · password reset' : ''}${b.active === false ? ' · disabled' : ''}`);
    await save();
    res.json(publicUser(u));
  }));

  // Photo library
  function mediaLinks(db) {
    const m = new Map();
    const put = (src, l) => { if (!m.has(src)) m.set(src, []); m.get(src).push(l); };
    for (const p of db.products) {
      for (const src of p.images || []) put(src, { sku: p.sku, name: p.name, color: '', colorName: 'Product photos' });
      for (const c of p.colors) for (const src of c.images) put(src, { sku: p.sku, name: p.name, color: c.code, colorName: c.name });
    }
    return m;
  }
  app.get('/api/admin/media', wrap(async (_req, res) => {
    const db = await getDb();
    const links = mediaLinks(db);
    res.json({
      media: db.media.map(x => ({ ...x, links: links.get(x.src) || [] })),
      products: db.products.map(p => ({ sku: p.sku, name: p.name, category: p.category, colors: [{ code: '', name: 'Product photos', hex: '#fff', count: (p.images || []).length }, ...p.colors.map(c => ({ code: c.code, name: c.name, hex: c.hex, count: c.images.length }))] })),
    });
  }));
  app.put('/api/admin/media/:id', wrap(async (req, res) => {
    const db = await getDb();
    const m = db.media.find(x => x.id === req.params.id);
    if (!m) return res.status(404).json({ error: 'Not found' });
    if (req.body?.category) m.category = String(req.body.category);
    if (req.body?.note !== undefined) m.note = String(req.body.note);
    audit(db, req, 'photo.updated', `${m.id} · ${m.category}`);
    await save();
    res.json(m);
  }));
  app.post('/api/admin/media/:id/:action', wrap(async (req, res) => {
    const db = await getDb();
    const m = db.media.find(x => x.id === req.params.id);
    const p = by(db.products, 'sku', req.body?.sku);
    if (p && !p.images) p.images = [];
    const c = !p ? null : req.body?.color ? p.colors.find(x => x.code === req.body.color) : { name: 'product photos', get images() { return p.images; }, set images(v) { p.images = v; } };
    if (!m || !c) return res.status(404).json({ error: 'Choose a product and a colour.' });
    if (req.params.action === 'link') {
      if (!c.images.includes(m.src)) c.images = req.body.cover ? [m.src, ...c.images] : [...c.images, m.src];
    } else if (req.params.action === 'unlink') {
      if (req.body.color && c.images.length === 1 && c.images[0] === m.src) return res.status(400).json({ error: 'This is the only photo of that colour. Add another one first.' });
      c.images = c.images.filter(x => x !== m.src);
    } else if (req.params.action === 'cover') {
      c.images = [m.src, ...c.images.filter(x => x !== m.src)];
    } else return res.status(400).json({ error: 'Unknown action' });
    audit(db, req, `photo.${req.params.action}`, `${m.id} · ${p.sku} ${c.name}`);
    await save();
    res.json({ ok: true });
  }));

  // Homepage banner
  app.put('/api/admin/banner', wrap(async (req, res) => {
    const db = await getDb();
    if (!Array.isArray(req.body?.slides) || !req.body.slides.length) return res.status(400).json({ error: 'Keep at least one slide.' });
    db.settings.banner = req.body.slides.slice(0, 12).map((s, i) => ({ ...s, id: s.id || `slide-${i + 1}` }));
    if (req.body.seconds !== undefined) db.settings.bannerSeconds = Math.min(30, Math.max(2, Number(req.body.seconds) || 6));
    audit(db, req, 'banner.updated', `${db.settings.banner.length} slides, ${db.settings.bannerSeconds}s each`);
    await save();
    res.json({ slides: db.settings.banner, seconds: db.settings.bannerSeconds });
  }));

  // Brand logo shown in the website header
  app.put('/api/admin/logo', wrap(async (req, res) => {
    const db = await getDb();
    const data = String(req.body?.dataUrl || '');
    if (!data) { db.settings.logo = ''; await save(); return res.json({ logo: '' }); }
    const m = data.match(/^data:image\/(png|jpeg|webp|svg\+xml);base64,(.+)$/);
    if (!m) return res.status(400).json({ error: 'Use a PNG, JPG, WebP or SVG file.' });
    if (m[2].length > 2.8e6) return res.status(400).json({ error: 'The logo file is too large. Keep it under 2 MB.' });
    if (!saveAsset) return res.status(501).json({ error: 'Logo upload works in the local version only.' });
    const ext = { png: 'png', jpeg: 'jpg', webp: 'webp', 'svg+xml': 'svg' }[m[1]];
    const url = await saveAsset(`images/brand/logo.${ext}`, m[2]);
    db.settings.logo = `${url}?v=${Date.now().toString(36)}`;
    audit(db, req, 'brand.logo_updated', url);
    await save();
    res.json({ logo: db.settings.logo });
  }));

  // Homepage blocks: order and visibility
  app.put('/api/admin/home', wrap(async (req, res) => {
    const db = await getDb();
    const blocks = (req.body?.blocks || []).filter(b => HOME_BLOCKS[b.id]);
    for (const id of Object.keys(HOME_BLOCKS)) if (!blocks.some(b => b.id === id)) blocks.push({ id, on: false });
    db.settings.home = blocks.map(b => ({ id: b.id, on: !!b.on }));
    audit(db, req, 'homepage.updated', db.settings.home.filter(b => b.on).map(b => b.id).join(' > '));
    await save();
    res.json(db.settings.home);
  }));

  // ---- Online store content: announcement bar, menu, footer, pages, photo uploads ----
  const T2 = v => ({ en: clip(v?.en, 400), ar: clip(v?.ar, 400) });
  const okHref = v => { const s2 = String(v || '').trim(); return /^(\/[\w\-/]*|https?:\/\/[^\s"'<>]+|mailto:[^\s"'<>]+|tel:\+?[\d\s-]+)$/.test(s2) ? s2.slice(0, 300) : ''; };
  const NAV_KINDS = ['all', 'track', 'category', 'page', 'link'];
  app.put('/api/admin/site', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb();
    const b = req.body || {};
    const site = db.settings.site;
    if (b.announce) site.announce = { on: b.announce.on !== false, seconds: Math.min(20, Math.max(2, Number(b.announce.seconds) || 4.5)), items: (b.announce.items || []).map(T2).filter(x => x.en || x.ar).slice(0, 8) };
    if (Array.isArray(b.nav)) site.nav = b.nav.filter(x => NAV_KINDS.includes(x.kind)).slice(0, 30).map((x, i) => ({ id: clip(x.id, 40) || `nav-${i}`, kind: x.kind, ref: clip(x.ref, 60), href: x.kind === 'link' ? okHref(x.href) : '', label: clip(x.label, 40), labelAr: clip(x.labelAr, 40), on: x.on !== false, desktop: !!x.desktop }));
    if (b.header) site.header = { showroomLink: b.header.showroomLink !== false };
    if (b.footer) {
      const f = b.footer;
      site.footer = {
        about: T2(f.about),
        columns: (f.columns || []).slice(0, 4).map((c, i) => ({ id: clip(c.id, 30) || `col-${i}`, title: T2(c.title), auto: ['categories', 'pages', 'guides'].includes(c.auto) ? c.auto : null, links: (c.links || []).slice(0, 12).map(l => ({ ...T2(l), href: okHref(l.href) })).filter(l => l.href && (l.en || l.ar)) })),
        visit: { title: T2(f.visit?.title), address: { en: clip(f.visit?.address?.en, 200).replace(/\\n/g, '\n'), ar: clip(f.visit?.address?.ar, 200) }, hours: T2(f.visit?.hours), phone: clip(f.visit?.phone, 30), whatsapp: clip(f.visit?.whatsapp, 30), email: clip(f.visit?.email, 80) },
        social: (f.social || []).slice(0, 8).map(x => ({ name: clip(x.name, 30), url: okHref(x.url) })).filter(x => x.name),
        payments: T2(f.payments), copyright: clip(f.copyright, 80) || 'Rana Gaber',
      };
    }
    audit(db, req, 'site.updated', Object.keys(b).join(', '));
    await save();
    res.json(site);
  }));

  const PAGE_RESERVED = ['products', 'p', 'bouquets', 'checkout', 'order', 'track', 'ar', 'en', 'os', 'api', 'images', 'fonts', 'sitemap', 'robots', 'u', 'assets', 'wasm', 'icons'];
  const BLOCK_TYPES = ['heading', 'text', 'image', 'button', 'question', 'divider', 'ride', 'prices'];
  app.put('/api/admin/pages', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb();
    const list = [];
    for (const pg of (req.body?.pages || []).slice(0, 60)) {
      const path = '/' + String(pg.path || '').toLowerCase().trim().replace(/^\/+|\/+$/g, '').replace(/[^a-z0-9\-/]+/g, '-').replace(/-+/g, '-');
      const first = path.split('/')[1] || '';
      const title = T2(pg.title);
      if (!title.en && !title.ar) return res.status(400).json({ error: 'Every page needs a title.' });
      if (path === '/' || (PAGE_RESERVED.includes(first) && !(first === 'help'))) return res.status(400).json({ error: `“${title.en || title.ar}”: the address ${path} is used by the store. Choose another.` });
      if ((db.settings.categories || []).some(c => `/${c.id}` === path)) return res.status(400).json({ error: `“${title.en}”: ${path} is a category address.` });
      if (list.some(x => x.path === path)) return res.status(400).json({ error: `Two pages use the address ${path}.` });
      list.push({
        id: clip(pg.id, 40) || path.slice(1).replace(/\//g, '-'), path, title, kicker: T2(pg.kicker),
        blocks: (pg.blocks || []).filter(x => BLOCK_TYPES.includes(x.type)).slice(0, 80).map((x, i) => ({ id: clip(x.id, 40) || `b${i}`, type: x.type, en: clip(x.en, 4000), ar: clip(x.ar, 4000), enText: clip(x.enText, 4000), arText: clip(x.arText, 4000), src: clip(x.src, 300), href: okHref(x.href) })),
        seo: { en: { title: clip(pg.seo?.en?.title, 80), description: clip(pg.seo?.en?.description, 200) }, ar: { title: clip(pg.seo?.ar?.title, 80), description: clip(pg.seo?.ar?.description, 200) } },
        visible: pg.visible !== false, footer: !!pg.footer, system: !!pg.system, guide: !!pg.guide, updatedAt: new Date().toISOString(),
      });
    }
    db.settings.pages = list;
    audit(db, req, 'pages.updated', list.map(x => x.path).join(', '));
    await save();
    res.json(list);
  }));

  // Photos uploaded from a phone or computer: kept in three sizes, then used anywhere on the store.
  app.post('/api/admin/media/upload', wrap(async (req, res) => {
    const db = await getDb();
    const b = req.body || {};
    const parts = {};
    for (const k of ['full', 'w480', 'w960']) {
      const m = String(b[k] || '').match(/^data:image\/webp;base64,([A-Za-z0-9+/=]+)$/);
      if (!m) { if (k === 'full') return res.status(400).json({ error: 'The photo could not be read. Try a JPG or PNG.' }); continue; }
      if (m[1].length > 1.9e6) return res.status(400).json({ error: 'This photo is too large even after resizing. Try a smaller one.' });
      parts[k] = m[1];
    }
    if (!saveAsset) return res.status(501).json({ error: 'Uploads are not available here.' });
    const id = `UP-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    const base = `images/uploads/${id.toLowerCase()}`;
    const src = await saveAsset(`${base}.webp`, parts.full);
    if (parts.w480) await saveAsset(`${base}.w480.webp`, parts.w480);
    if (parts.w960) await saveAsset(`${base}.w960.webp`, parts.w960);
    const m = { id, src, category: clip(b.category, 40) || 'uploads', folder: 'upload', note: clip(b.name, 120), width: Number(b.width) || 0, height: Number(b.height) || 0, at: new Date().toISOString(), by: req.user?.name || '' };
    db.media.unshift(m);
    audit(db, req, 'photo.uploaded', `${id} ${m.note}`);
    await save();
    res.status(201).json(m);
  }));

  // Categories: names, order, visibility, cover photo
  const RESERVED = ['products', 'p', 'bouquets', 'faq', 'help', 'about', 'checkout', 'order', 'track', 'ar', 'en', 'os', 'api', 'images', 'fonts', 'sitemap', 'robots'];
  app.put('/api/admin/categories', wrap(async (req, res) => {
    const db = await getDb();
    const list = [];
    for (const c of req.body?.categories || []) {
      const en = String(c.en || '').trim();
      if (!en) continue;
      const id = String(c.id || en).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (!id || RESERVED.includes(id)) return res.status(400).json({ error: `"${en}" can't be used as a category address. Try another name.` });
      if (list.some(x => x.id === id)) return res.status(400).json({ error: `Two categories are called ${en}.` });
      list.push({ id, en, ar: String(c.ar || '').trim() || en, visible: c.visible !== false, image: c.image || '', desc: { en: clip(c.desc?.en, 600), ar: clip(c.desc?.ar, 600) } });
    }
    if (!list.length) return res.status(400).json({ error: 'Keep at least one category.' });
    const gone = db.settings.categories.filter(c => !list.some(x => x.id === c.id) && db.products.some(p => p.category === c.id));
    if (gone.length) return res.status(409).json({ error: `${gone.map(c => c.en).join(', ')} still has products. Move them to another category first.` });
    db.settings.categories = list;
    audit(db, req, 'categories.updated', list.map(c => c.en).join(', '));
    await save();
    res.json(list);
  }));
  // Puts products into a category in the given order (moves them if they were elsewhere).
  app.put('/api/admin/categories/:id/products', wrap(async (req, res) => {
    const db = await getDb();
    const cat = db.settings.categories.find(c => c.id === req.params.id);
    if (!cat) return res.status(404).json({ error: 'Category not found' });
    const skus = Array.isArray(req.body?.skus) ? req.body.skus : [];
    skus.forEach((sku, i) => { const p = by(db.products, 'sku', sku); if (p) { p.category = cat.id; p.rank = i + 1; } });
    audit(db, req, 'category.products_ordered', `${cat.en}: ${skus.join(', ')}`);
    await save();
    res.json({ ok: true });
  }));
  app.get('/api/admin/locations', (_req, res) => res.json(LOCATIONS));

  app.get('/api/admin/summary', wrap(async (_req, res) => {
    const db = await getDb();
    const now = Date.now();
    const inRange = (o, a, b) => { const t = new Date(o.createdAt).getTime(); return t >= now - a * day && t < now - b * day; };
    const revenue = list => list.filter(o => !['cancelled', 'returned'].includes(o.status)).reduce((a, o) => a + o.total - o.shipping, 0);
    const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
    const today = db.orders.filter(o => new Date(o.createdAt) >= startToday);
    const last7 = db.orders.filter(o => inRange(o, 7, 0));
    const prev7 = db.orders.filter(o => inRange(o, 14, 7));
    const last30 = db.orders.filter(o => inRange(o, 30, 0));
    const daily = [];
    for (let d = 29; d >= 0; d--) {
      const s = new Date(startToday.getTime() - d * day);
      const e = new Date(s.getTime() + day);
      const list = db.orders.filter(o => { const t = new Date(o.createdAt); return t >= s && t < e; });
      daily.push({ date: s.toISOString().slice(0, 10), boutique: revenue(list.filter(o => o.channel !== 'online')), online: revenue(list.filter(o => o.channel === 'online')), orders: list.length });
    }
    const units = db.stock.reduce((a, s) => a + s.onHand, 0);
    const stockValue = db.stock.reduce((a, s) => { const v = by(db.variants, 'sku', s.sku); return a + (v ? v.cost * s.onHand : 0); }, 0);
    const lowStock = [];
    for (const v of db.variants) {
      const p = by(db.products, 'sku', v.productSku);
      if (!p?.isMaterial || p.status === 'archived') continue;
      const a = available(db, v.sku);
      if (a <= (p.min || 0)) {

        lowStock.push({ sku: v.sku, name: p.name, unit: p.unit, color: p.colors.find(c => c.code === v.color)?.name, size: v.size, available: a, image: p.colors.find(c => c.code === v.color)?.images[0] });
      }
    }
    res.json({
      today: { orders: today.length, revenue: revenue(today), open: db.orders.filter(o => OPEN.includes(o.status)).length, toPack: db.orders.filter(o => ['new', 'confirmed'].includes(o.status)).length },
      week: { revenue: revenue(last7), prev: revenue(prev7), orders: last7.length, prevOrders: prev7.length, aov: last7.length ? Math.round(revenue(last7) / last7.filter(o => !['cancelled', 'returned'].includes(o.status)).length) : 0 },
      month: { revenue: revenue(last30), orders: last30.length, online: revenue(last30.filter(o => o.channel === 'online')), boutique: revenue(last30.filter(o => o.channel !== 'online')) },
      stock: { units, value: stockValue, low: lowStock.filter(x => x.available > 0).length, out: lowStock.filter(x => x.available === 0).length },
      ...(() => {
        const open = db.orders.filter(o => o.booking && OPEN.includes(o.status)), bal = o => Math.max(0, o.total - (o.payments || []).reduce((a, p) => a + p.amount, 0));
        return { due: open.filter(o => o.eventDate).sort((a, b) => a.eventDate.localeCompare(b.eventDate)).slice(0, 12).map(o => ({ id: o.id, customer: o.customer, phone: o.phone, eventDate: o.eventDate, eventType: o.eventType, status: o.status, fulfilment: o.fulfilment, area: o.area, total: o.total, left: bal(o), images: o.lines.map(l => l.image) })),
          waitingDeposit: open.filter(o => o.status === 'new').length, making: open.filter(o => o.status === 'making').length, ready: open.filter(o => o.status === 'packed').length, toCollect: open.reduce((a, o) => a + bal(o), 0), held: open.reduce((a, o) => a + (o.payments || []).reduce((x, p) => x + p.amount, 0), 0) };
      })(),
      daily, lowStock: lowStock.sort((a, b) => a.available - b.available).slice(0, 12),
      queue: db.orders.filter(o => OPEN.includes(o.status)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8),
      inbound: db.purchaseOrders.filter(p => p.status === 'in_transit'),
    });
  }));

  // Products
  app.get('/api/admin/products', wrap(async (_req, res) => {
    const db = await getDb();
    // Pieces sold in the last 30 days, counted once for all products.
    const soldMap = new Map();
    for (const o of db.orders) { if (!DONE.includes(o.status) || Date.now() - new Date(o.createdAt) >= 30 * day) continue; for (const l of o.lines) soldMap.set(l.productSku, (soldMap.get(l.productSku) || 0) + l.qty); }
    res.json(db.products.filter(p => !p.isMaterial).sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)).map(p => {
      const vs = all(db.variants, 'productSku', p.sku);
      const units = vs.reduce((a, v) => a + all(db.stock, 'sku', v.sku).reduce((b, s) => b + s.onHand, 0), 0);
      const sold30 = soldMap.get(p.sku) || 0;
      return { ...p, variantCount: vs.length, units, sold30, cost: (p.recipe || []).reduce((a, m) => a + m.qty * (by(db.variants, 'sku', m.sku)?.cost || 0), 0), cover: p.colors[0]?.images[0] || p.images?.[0] || '' };
    }));
  }));

  app.get('/api/admin/products/:sku', wrap(async (req, res) => {
    const db = await getDb();
    const p = by(db.products, 'sku', req.params.sku);
    if (!p) return res.status(404).json({ error: 'Not found' });
    const variants = all(db.variants, 'productSku', p.sku).map(v => ({ ...v, stock: Object.fromEntries(LOCATIONS.map(l => { const s = db.stock.find(x => x.sku === v.sku && x.location === l.id); return [l.id, s ? { onHand: s.onHand, reserved: s.reserved } : { onHand: 0, reserved: 0 }]; })) }));
    const recipe = (p.recipe || []).map(m => { const v = by(db.variants, 'sku', m.sku), k = v && by(db.products, 'sku', v.productSku); return { ...m, name: k?.nameAr || k?.name || m.sku, unit: k?.unit || '', cost: v?.cost || 0 }; });
    res.json({ ...p, variants, recipe, recipeCost: recipe.reduce((a, m) => a + m.qty * m.cost, 0) });
  }));

  app.post('/api/admin/products', wrap(async (req, res) => {
    const db = await getDb();
    const b = req.body || {};
    if (!b.name || !b.category || !b.price) return res.status(400).json({ error: 'Name, category and price are required.' });
    const letter = { wedding: 'W', engagement: 'E', fatiha: 'F', 'katb-ketab': 'K' }[b.category] || 'B';
    const nums = db.products.map(p => p.sku.match(new RegExp(`^${letter}-(\\d+)$`))).filter(Boolean).map(m => Number(m[1]));
    const sku = `${letter}-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(2, '0')}`;
    const sizes = ['OS'];
    const colors = [{ code: 'STD', name: 'As pictured', nameAr: 'زي الصورة', hex: '#ffffff', images: b.images || [] }];
    if (!db.settings.categories.some(c => c.id === b.category)) return res.status(400).json({ error: 'Choose a category.' });
    const product = { rank: db.products.filter(x => x.category === b.category).length + 1, images: [...new Set([...(b.images || []), ...colors.flatMap(c => c.images)])], sku, slug: `${b.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${sku.toLowerCase().replace('-', '')}`.replace(/^-/, ''), style: b.style || 'hand', tones: Array.isArray(b.tones) ? b.tones : [], flowers: clip(b.flowers, 200), flowersAr: clip(b.flowersAr, 200), name: b.name, nameAr: b.nameAr || b.name, category: b.category, collection: b.collection || 'core', price: Number(b.price), line: b.line || '', lineAr: b.lineAr || '', spec: b.spec || '', material: b.material || '', fit: b.fit || '', sizes, colors, status: b.status || 'draft', isNew: true };
    db.products.push(product);
    for (const c of colors) for (const s of sizes) {
      const vsku = `${sku}-${c.code}-${s}`;
      db.variants.push({ sku: vsku, productSku: sku, color: c.code, size: s, barcode: '', cost: 0 });
      for (const l of LOCATIONS) db.stock.push({ sku: vsku, location: l.id, onHand: Number(b.opening?.[l.id]) || 0, reserved: 0 });
    }
    audit(db, req, 'product.created', `${sku} ${b.name}`);
    await save();
    res.status(201).json(product);
  }));

  app.put('/api/admin/products/:sku', wrap(async (req, res) => {
    const db = await getDb();
    const p = by(db.products, 'sku', req.params.sku);
    if (!p) return res.status(404).json({ error: 'Not found' });
    // Two people editing the same product: the second save is stopped instead of quietly overwriting the first.
    if ('base' in req.body && (req.body.base || null) !== (p.updatedAt || null)) return res.status(409).json({ error: `${p.updatedBy || 'Someone'} changed this product a moment ago. Close it and open it again to see their changes.` });
    const price = 'price' in req.body ? Number(req.body.price) : p.price;
    if (!Number.isFinite(price) || price < 0 || price > 1e6) return res.status(400).json({ error: 'Check the price.' });
    const allowed = ['name', 'nameAr', 'price', 'line', 'lineAr', 'spec', 'material', 'fit', 'status', 'collection', 'isNew', 'category', 'style', 'tones', 'flowers', 'flowersAr'];
    const changes = [];
    for (const k of allowed) if (k in req.body && JSON.stringify(req.body[k]) !== JSON.stringify(p[k])) { changes.push(`${k}: ${p[k]} → ${req.body[k]}`); p[k] = k === 'price' ? Number(req.body[k]) : req.body[k]; }
    if ('cost' in req.body) { p.cost = Number(req.body.cost); for (const v of all(db.variants, 'productSku', p.sku)) v.cost = Number(req.body.cost); }
    p.updatedAt = new Date().toISOString(); p.updatedBy = req.user.name;
    audit(db, req, 'product.updated', `${p.sku} ${changes.join(', ')}`);
    await save();
    res.json(p);
  }));

  // Colours and sizes on a product. Adding one creates every new colour and
  // size combination with zero stock; stock is then added from Stock.
  function makeVariant(db, p, color, size) {
    const sku = `${p.sku}-${color}-${size}`;
    if (db.variants.some(v => v.sku === sku)) return;
    db.variants.push({ sku, productSku: p.sku, color, size, barcode: '', cost: p.cost ?? 0 });
    for (const l of LOCATIONS) db.stock.push({ sku, location: l.id, onHand: 0, reserved: 0 });
  }
  function dropVariants(db, list) {
    const held = list.filter(v => db.stock.some(s => s.sku === v.sku && (s.onHand > 0 || s.reserved > 0)));
    if (held.length) return `There is stock on ${held.map(v => `${v.color} ${v.size}`).join(', ')}. Move it to zero in Stock first.`;
    const skus = new Set(list.map(v => v.sku));
    db.variants = db.variants.filter(v => !skus.has(v.sku));
    db.stock = db.stock.filter(s => !skus.has(s.sku));
    return '';
  }
  app.post('/api/admin/products/:sku/options', wrap(async (req, res) => {
    const db = await getDb();
    const p = by(db.products, 'sku', req.params.sku);
    if (!p) return res.status(404).json({ error: 'Not found' });
    const { action, color, size, images } = req.body || {};
    if (action === 'add-color') {
      const c = db.settings.colors.find(x => x.code === color);
      if (!c) return res.status(400).json({ error: 'Add this colour in Settings first.' });
      if (p.colors.some(x => x.code === color)) return res.status(409).json({ error: `${c.name} is already on this product.` });
      p.colors.push({ code: c.code, name: c.name, nameAr: c.nameAr || c.name, hex: c.hex, images: Array.isArray(images) && images.length ? images : [...(p.images || [])] });
      for (const s of p.sizes) makeVariant(db, p, c.code, s);
      audit(db, req, 'product.colour_added', `${p.sku} ${c.name}`);
    } else if (action === 'remove-color') {
      const err = dropVariants(db, db.variants.filter(v => v.productSku === p.sku && v.color === color));
      if (err) return res.status(409).json({ error: err });
      p.colors = p.colors.filter(x => x.code !== color);
      audit(db, req, 'product.colour_removed', `${p.sku} ${color}`);
    } else if (action === 'add-size') {
      const s = String(size || '').trim();
      if (!db.settings.sizes.includes(s)) return res.status(400).json({ error: 'Add this size in Settings first.' });
      if (p.sizes.map(String).includes(s)) return res.status(409).json({ error: `Size ${s} is already on this product.` });
      p.sizes = [...p.sizes.map(String), s].sort((a, b) => db.settings.sizes.indexOf(a) - db.settings.sizes.indexOf(b));
      for (const c of p.colors) makeVariant(db, p, c.code, s);
      audit(db, req, 'product.size_added', `${p.sku} ${s}`);
    } else if (action === 'remove-size') {
      const s = String(size);
      const err = dropVariants(db, db.variants.filter(v => v.productSku === p.sku && String(v.size) === s));
      if (err) return res.status(409).json({ error: err });
      p.sizes = p.sizes.map(String).filter(x => x !== s);
      audit(db, req, 'product.size_removed', `${p.sku} ${s}`);
    } else if (action === 'product-images') {
      if (!Array.isArray(images)) return res.status(400).json({ error: 'Send the photos in order.' });
      p.images = images;
    } else if (action === 'color-images') {
      const c = p.colors.find(x => x.code === color);
      if (!c || !Array.isArray(images)) return res.status(400).json({ error: 'Choose a colour and its photos.' });
      c.images = images;
    } else return res.status(400).json({ error: 'Unknown action' });
    await save();
    res.json({ ok: true });
  }));

  // Master lists of colours and sizes
  app.put('/api/admin/lists', wrap(async (req, res) => {
    const db = await getDb();
    const { colors, sizes } = req.body || {};
    if (Array.isArray(colors)) {
      const seen = new Set();
      const clean = [];
      for (const c of colors) {
        const name = String(c.name || '').trim();
        if (!name) continue;
        const code = (c.code || name.replace(/[^a-z]/gi, '').slice(0, 3) || 'CLR').toUpperCase();
        let k = code; let n = 2;
        while (seen.has(k)) k = `${code.slice(0, 2)}${n++}`;
        seen.add(k);
        clean.push({ code: k, name, nameAr: String(c.nameAr || '').trim() || name, hex: /^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : '#999999' });
      }
      const inUse = db.settings.colors.filter(c => !clean.some(x => x.code === c.code) && db.products.some(p => p.colors.some(pc => pc.code === c.code)));
      if (inUse.length) return res.status(409).json({ error: `${inUse.map(c => c.name).join(', ')} is still on products. Remove it from those products first.` });
      db.settings.colors = clean;
    }
    if (Array.isArray(sizes)) {
      const clean = [...new Set(sizes.map(s => String(s).trim()).filter(Boolean))];
      const inUse = db.settings.sizes.filter(s => !clean.includes(s) && db.products.some(p => p.sizes.map(String).includes(s)));
      if (inUse.length) return res.status(409).json({ error: `Size ${inUse.join(', ')} is still on products. Remove it from those products first.` });
      db.settings.sizes = clean;
    }
    audit(db, req, 'settings.lists_updated', `${db.settings.colors.length} colours, ${db.settings.sizes.length} sizes`);
    await save();
    res.json({ colors: db.settings.colors, sizes: db.settings.sizes });
  }));

  // Stock
  app.get('/api/admin/stock', wrap(async (_req, res) => {
    const db = await getDb();
    const idx = stockIndex(db);
    res.json(db.variants.map(v => {
      const p = by(db.products, 'sku', v.productSku);
      const c = p.colors.find(x => x.code === v.color) || { name: v.color, hex: '#999', images: p.images || [] };
      const per = Object.fromEntries(LOCATIONS.map(l => { const s = idx.get(`${v.sku}@${l.id}`) || { onHand: 0, reserved: 0 }; return [l.id, { onHand: s.onHand, reserved: s.reserved }]; }));
      return { sku: v.sku, productSku: p.sku, name: p.name, category: p.category, collection: p.collection, color: c.name, hex: c.hex, size: v.size, image: c.images[0], cost: v.cost, price: p.price, wholesale: p.wholesale || 0, half: p.half || 0, pack: p.pack || null, maxDisc: p.maxDisc || 0, status: p.status, nameAr: p.nameAr, isMaterial: !!p.isMaterial, custom: !!p.custom, unit: p.unit || '', min: p.min || 0, barcode: v.barcode, per, available: available(db, v.sku) };
    }));
  }));

  app.post('/api/admin/stock/adjust', wrap(async (req, res) => {
    const db = await getDb();
    const { sku, location, qty, reason } = req.body || {};
    const delta = Number(qty);
    if (!db.variants.some(v => v.sku === sku) || !LOCATIONS.some(l => l.id === location) || !Number.isFinite(delta) || !delta || Math.abs(delta) > 100000) return res.status(400).json({ error: 'Choose an item, a location and the change.' });
    if (!reason) return res.status(400).json({ error: 'A reason is required for every adjustment.' });
    const r = row(db, sku, location);
    if (r.onHand + delta < r.reserved) return res.status(409).json({ error: `Only ${r.onHand - r.reserved} unreserved at this location.` });
    r.onHand = Math.round((r.onHand + delta) * 100) / 100;
    move(db, req, 'adjustment', sku, location, delta, reason);
    audit(db, req, 'stock.adjusted', `${sku} @ ${location} ${delta > 0 ? '+' : ''}${delta} (${reason})`);
    await save();
    res.json(r);
  }));

  app.post('/api/admin/stock/transfer', wrap(async (req, res) => {
    const db = await getDb();
    const { sku, from, to, qty } = req.body || {};
    const n = Number(qty);
    if (from === to || !Number.isInteger(n) || n < 1) return res.status(400).json({ error: 'Choose two different locations and a quantity.' });
    const a = row(db, sku, from), b = row(db, sku, to);
    if (a.onHand - a.reserved < n) return res.status(409).json({ error: `Only ${a.onHand - a.reserved} available to move.` });
    a.onHand -= n; b.onHand += n;
    move(db, req, 'transfer_out', sku, from, -n, `to ${to}`);
    move(db, req, 'transfer_in', sku, to, n, `from ${from}`);
    audit(db, req, 'stock.transferred', `${sku} ${n} ${from} → ${to}`);
    await save();
    res.json({ from: a, to: b });
  }));

  // Bulk stock sheet: one row per product, colour and size with the quantity at each location.
  // Adds missing colours and sizes to the product, creates the variants and SETS the stock to the counted number.
  app.post('/api/admin/stock/import', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb();
    const rows = Array.isArray(req.body?.rows) ? req.body.rows.slice(0, 3000) : null;
    if (!rows || !rows.length) return res.status(400).json({ error: 'The sheet is empty.' });
    const dry = !!req.body.dryRun;
    const norm = x => String(x ?? '').trim();
    const key = x => norm(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
    const problems = [], plan = [];
    rows.forEach((r, i) => {
      const line = i + 2;
      const ref = key(r.product || r.sku);
      const p = db.products.find(x => key(x.sku) === ref || key(x.name) === ref || key(x.slug) === ref);
      if (!p) return problems.push(`Row ${line}: no product called “${norm(r.product || r.sku)}”.`);
      const colour = norm(r.colour || r.color);
      if (!colour) return problems.push(`Row ${line}: the colour is empty.`);
      // The size column: 3000K, 4000K, 6500K, 2700–6500K, RGB, or empty for one option.
      const raw = norm(r['size'] ?? r.light ?? r.size ?? '').toUpperCase().replace(/\s+/g, '').replace(/-/g, '–');
      const size = !raw || raw === 'OS' || raw === 'ONE' ? 'OS' : /^\d{4}K$/.test(raw) || raw === '2700–6500K' || raw === 'RGB' ? raw : (/^\d{4}$/.test(raw) ? `${raw}K` : null);
      if (!size) return problems.push(`Row ${line}: size “${norm(r['size'] ?? r.size)}” should look like 3000K, 4000K, 6500K or RGB.`);
      const qty = {};
      for (const l of LOCATIONS) {
        const raw = norm(r[l.id] ?? r[l.short.toLowerCase()] ?? r[l.id.toLowerCase()] ?? '0') || '0';
        const n = Number(raw);
        if (!Number.isInteger(n) || n < 0 || n > 1000) return problems.push(`Row ${line}: quantity “${raw}” for ${l.short} must be a whole number from 0 to 1000.`);
        qty[l.id] = n;
      }
      // photos: which of the product's photos show this colour, by number from 0, e.g. "0-6" or "0,2,5"
      let pics = null;
      const ph = norm(r.photos);
      if (ph) {
        const idx = [];
        for (const part of ph.split(/[,; ]+/).filter(Boolean)) {
          const m = part.match(/^(\d+)(?:-(\d+))?$/);
          if (!m) return problems.push(`Row ${line}: photos “${ph}” should look like 0-6 or 0,2,5.`);
          for (let k = Number(m[1]); k <= Number(m[2] ?? m[1]); k++) idx.push(k);
        }
        pics = idx.map(k => (p.images || [])[k]).filter(Boolean);
        if (!pics.length) return problems.push(`Row ${line}: ${p.name} has no photo numbered ${ph}.`);
      }
      if (Object.keys(qty).length === LOCATIONS.length) plan.push({ p, colour, hex: norm(r.hex), size, qty, line, pics });
    });
    if (problems.length) return res.status(400).json({ error: `${problems.length} row${problems.length > 1 ? 's' : ''} to fix before importing.`, problems: problems.slice(0, 50) });
    const summary = { rows: plan.length, newColours: 0, newSizes: 0, newVariants: 0, units: 0 };
    if (dry) {
      for (const x of plan) summary.units += Object.values(x.qty).reduce((a, b) => a + b, 0);
      return res.json({ ...summary, dryRun: true });
    }
    for (const x of plan) {
      const { p } = x;
      let c = db.settings.colors.find(k => key(k.name) === key(x.colour) || key(k.code) === key(x.colour));
      if (!c) {
        let code = x.colour.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'CLR';
        while (db.settings.colors.some(k => k.code === code)) code = code.slice(0, 2) + String.fromCharCode(65 + Math.floor(Math.random() * 26));
        c = { code, name: x.colour.replace(/\b\w/g, m => m.toUpperCase()), nameAr: x.colour, hex: /^#[0-9a-f]{6}$/i.test(x.hex) ? x.hex : '#999999' };
        db.settings.colors.push(c);
      }
      const own = p.colors.find(k => k.code === c.code);
      if (!own) {
        p.colors.push({ code: c.code, name: c.name, nameAr: c.nameAr || c.name, hex: c.hex, images: x.pics || [...(p.images || [])] });
        summary.newColours++;
      } else if (x.pics) own.images = x.pics;
      if (!p.sizes.map(String).includes(x.size)) {
        const kv = v => (v === 'OS' ? 0 : parseInt(v, 10) || 9999);
        if (x.size !== 'OS' && !db.settings.sizes.includes(x.size)) db.settings.sizes = [...db.settings.sizes, x.size].sort((a, b) => kv(a) - kv(b));
        p.sizes = [...p.sizes.map(String), x.size].sort((a, b) => kv(a) - kv(b));
        summary.newSizes++;
      }
      for (const s of p.sizes) for (const k of p.colors) {
        const before = db.variants.length;
        makeVariant(db, p, k.code, String(s));
        summary.newVariants += db.variants.length - before;
      }
      const v = db.variants.find(k => k.productSku === p.sku && k.color === c.code && String(k.size) === x.size);
      for (const l of LOCATIONS) {
        const r = row(db, v.sku, l.id);
        const want = Math.max(x.qty[l.id], r.reserved);
        const diff = want - r.onHand;
        if (diff) { r.onHand = want; move(db, req, 'count', v.sku, l.id, diff, 'stock sheet import'); }
        summary.units += x.qty[l.id];
      }
      if (p.status !== 'active' && req.body.activate) p.status = 'active';
    }
    audit(db, req, 'stock.imported', `${summary.rows} rows, ${summary.units} units, ${summary.newVariants} new variants`);
    await save();
    res.json(summary);
  }));

  app.post('/api/admin/stock/count', wrap(async (req, res) => {
    const db = await getDb();
    const { location, counts } = req.body || {};
    if (!LOCATIONS.some(l => l.id === location) || !Array.isArray(counts)) return res.status(400).json({ error: 'Invalid count sheet.' });
    let variance = 0;
    for (const c of counts) {
      const r = row(db, c.sku, location);
      const counted = Math.max(0, Number(c.counted) || 0);
      const diff = counted - r.onHand;
      if (diff) { r.onHand = counted; variance += diff; move(db, req, 'count', c.sku, location, diff, 'cycle count'); }
    }
    audit(db, req, 'stock.counted', `${location} ${counts.length} lines, variance ${variance}`);
    await save();
    res.json({ lines: counts.length, variance });
  }));

  app.get('/api/admin/movements', wrap(async (req, res) => {
    const db = await getDb();
    const sku = req.query.sku;
    res.json(db.movements.filter(m => !sku || m.sku === sku).slice(0, 300));
  }));

  // Orders
  app.get('/api/admin/orders', wrap(async (_req, res) => {
    const db = await getDb();
    res.json([...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }));

  // Returns and exchanges
  app.get('/api/admin/returns', wrap(async (_req, res) => res.json((await getDb()).returns)));
  app.post('/api/admin/returns', wrap(async (req, res) => {
    const db = await getDb();
    const { orderId, skus, qtys, type = 'exchange', reason } = req.body || {}, restock = false;
    const o = db.orders.find(x => x.id === orderId);
    if (!o || o.status !== 'completed') return res.status(400).json({ error: 'Only completed orders can be returned or exchanged.' });
    const days = (Date.now() - new Date(o.createdAt)) / day;
    if (days > db.settings.exchangeDays) return res.status(409).json({ error: `This order is ${Math.floor(days)} days old; the policy allows ${db.settings.exchangeDays}.` });
    // How many of each line come back; what was refunded before is not counted twice.
    const lines = [];
    for (const [i, l] of o.lines.entries()) {
      const left = l.qty - (l.returned || 0);
      const n = qtys && typeof qtys === 'object' ? Math.min(left, Math.max(0, Number(qtys[i]) || 0)) : (!skus?.length || skus.includes(l.sku)) ? left : 0;
      if (n > 0) lines.push({ i, sku: l.sku, qty: n });
    }
    if (!lines.length) return res.status(400).json({ error: 'Choose what is coming back.' });
    const back = o.location === 'WH' && o.channel === 'boutique' ? 'WH' : 'SHR';
    if (restock) for (const l of lines) { row(db, l.sku, back).onHand += l.qty; move(db, req, 'return', l.sku, back, l.qty, o.id); }
    const rt = { id: nextId(db.returns, 'RT', 301), orderId, createdAt: new Date().toISOString(), lines: lines.map(l => ({ sku: l.sku, qty: l.qty })), type, reason: reason || 'Not given', status: 'closed', restock, by: req.user?.name || 'staff' };
    db.returns.unshift(rt);
    if (type === 'refund') {
      ensureTill(db);
      const want = String(req.body?.refundAccount || ''), acct = db.accounts.find(a => a.code === want);
      const refundAccount = want === '1200' ? (o.customerId ? '1200' : undefined) : acct?.role === 'cash' ? want : undefined;
      const whole = o.lines.every((l, i) => (l.returned || 0) + (lines.find(x => x.i === i)?.qty || 0) >= l.qty) && !o.lines.some(l => l.returned);
      const cn = creditNote(db, o, null, { refundAccount, restock, by: req.user?.name || 'staff', reason: rt.reason, part: whole ? null : lines });
      for (const l of lines) o.lines[l.i].returned = (o.lines[l.i].returned || 0) + l.qty;
      rt.creditNoteId = cn.id; rt.amount = cn.gross; rt.refundAccount = cn.account;
      const s = openShiftOf(db, req.user.id); if (s) rt.shiftId = s.id;
      if (o.lines.every(l => (l.returned || 0) >= l.qty)) o.status = 'returned';
      o.history.push({ at: rt.createdAt, status: o.status === 'returned' ? 'returned' : 'part returned', by: req.user?.name || 'staff', note: cn.id });
    }
    audit(db, req, 'return.created', `${rt.id} for ${orderId} (${type})`);
    await save();
    res.status(201).json(rt);
  }));

  // Customers
  app.get('/api/admin/customers', wrap(async (_req, res) => {
    const db = await getDb();
    res.json(db.customers.map(c => {
      const orders = db.orders.filter(o => o.customerId === c.id && !['cancelled'].includes(o.status));
      const spend = orders.filter(o => o.status !== 'returned').reduce((a, o) => a + o.total, 0);
      const last = orders.map(o => o.createdAt).sort().pop() || null;
      const tier = orders.length > 1 ? 'Returning' : orders.length ? 'Client' : 'Prospect';
      return { ...c, orders: orders.length, spend, last, tier };
    }).sort((a, b) => b.spend - a.spend));
  }));

  app.patch('/api/admin/customers/:id', wrap(async (req, res) => {
    const db = await getDb();
    const c = db.customers.find(x => x.id === req.params.id);
    if (!c) return res.status(404).json({ error: 'Not found' });
    for (const k of ['notes', 'consent', 'area', 'sizes']) if (k in req.body) c[k] = req.body[k];
    audit(db, req, 'customer.updated', c.id);
    await save();
    res.json(c);
  }));

  // Purchasing
  app.get('/api/admin/purchasing', wrap(async (_req, res) => {
    const db = await getDb();
    res.json({ suppliers: db.suppliers, orders: db.purchaseOrders });
  }));
  app.post('/api/admin/suppliers', wrap(async (req, res) => {
    const db = await getDb();
    const b = req.body || {};
    const name = String(b.name || '').trim();
    if (name.length < 2) return res.status(400).json({ error: 'Add the supplier name.' });
    if (db.suppliers.some(x => x.name.toLowerCase() === name.toLowerCase())) return res.status(409).json({ error: 'This supplier is already on the list.' });
    const sup = { id: nextId(db.suppliers, 'SUP', 1).replace(/SUP-(\d+)/, (_, n) => `SUP-${n.padStart(2, '0')}`), name, country: String(b.country || 'Egypt').trim(), leadDays: Math.max(1, Number(b.leadDays) || 14), terms: String(b.terms || '').trim(), contact: String(b.contact || '').trim(), categories: Array.isArray(b.categories) ? b.categories : [] };
    db.suppliers.push(sup);
    audit(db, req, 'supplier.created', `${sup.id} ${sup.name}`);
    await save();
    res.status(201).json(sup);
  }));

  app.post('/api/admin/purchase-orders', wrap(async (req, res) => {
    const db = await getDb();
    const { supplierId, lines } = req.body || {};
    if (!db.suppliers.some(s => s.id === supplierId) || !lines?.length) return res.status(400).json({ error: 'Choose a supplier and add lines.' });
    const po = { id: nextId(db.purchaseOrders, 'PO', 141).replace(/PO-(\d+)/, (_, n) => `PO-${n.padStart(4, '0')}`), supplierId, status: 'draft', createdAt: new Date().toISOString(), eta: null, lines: lines.map(l => ({ sku: l.sku, qty: Number(l.qty), cost: Number(l.cost) || by(db.variants, 'sku', l.sku)?.cost || 0 })) };
    db.purchaseOrders.unshift(po);
    audit(db, req, 'po.created', po.id);
    await save();
    res.status(201).json(po);
  }));
  app.post('/api/admin/purchase-orders/:id/:action', wrap(async (req, res) => {
    const db = await getDb();
    const po = db.purchaseOrders.find(x => x.id === req.params.id);
    if (!po) return res.status(404).json({ error: 'Not found' });
    const action = req.params.action;
    if (action === 'send' && po.status === 'draft') { po.status = 'in_transit'; po.eta = new Date(Date.now() + (db.suppliers.find(s => s.id === po.supplierId)?.leadDays || 30) * day).toISOString(); }
    else if (action === 'receive' && po.status === 'in_transit') {
      for (const l of po.lines) {
        // Weighted average cost: the item's cost becomes the average of what is on hand and what just arrived.
        const v = by(db.variants, 'sku', l.sku);
        const have = all(db.stock, 'sku', l.sku).reduce((a, x) => a + Math.max(0, x.onHand), 0);
        if (v && Number(l.cost) > 0) {
          const exact = have * (Number(v.cost) || 0) + l.qty * Number(l.cost);
          v.cost = Math.round((exact / (have + l.qty)) * 100) / 100;
          ensureAccounting(db);
          stockRevalue(db, (have + l.qty) * v.cost - exact, `Average cost rounding ${l.sku}`, req.user?.name || 'system');
        }
        row(db, l.sku, 'WH').onHand += l.qty; move(db, req, 'receipt', l.sku, 'WH', l.qty, po.id);
      }
      po.status = 'received'; po.receivedAt = new Date().toISOString();
      if (req.body?.supplierRef) po.supplierRef = clip(req.body.supplierRef, 60);
      ensureAccounting(db);
      po.billId = billFromPO(db, po, req.user?.name || 'staff').id;
    } else return res.status(409).json({ error: `Cannot ${action} a ${po.status.replace('_', ' ')} purchase order.` });
    audit(db, req, `po.${action}`, po.id);
    await save();
    res.json(po);
  }));

  // Reports
  app.get('/api/admin/reports', wrap(async (req, res) => {
    const db = await getDb();
    const days = Number(req.query.days) || 30;
    const since = Date.now() - days * day;
    const sold = db.orders.filter(o => new Date(o.createdAt) >= since && !['cancelled'].includes(o.status));
    const net = sold.filter(o => o.status !== 'returned');
    const group = (keyFn, list = net) => { const m = {}; for (const o of list) { const k = keyFn(o); m[k] ||= { key: k, orders: 0, revenue: 0 }; m[k].orders++; m[k].revenue += o.total - o.shipping; } return Object.values(m).sort((a, b) => b.revenue - a.revenue); };
    const byCategory = {}; const byProduct = {}; const sizeCurve = {}; const byColor = {};
    for (const o of net) for (const l of o.lines) {
      const p = by(db.products, 'sku', l.productSku);
      if (!p) continue;
      const cost = o.materialsCost ? o.materialsCost * (l.price * l.qty / (o.subtotal || 1)) / l.qty : 0;
      byCategory[p.category] ||= { key: p.category, units: 0, revenue: 0, margin: 0 };
      if (o.materialsCost) byCategory[p.category].costed = (byCategory[p.category].costed || 0) + l.price * l.qty;
      byCategory[p.category].units += l.qty; byCategory[p.category].revenue += l.price * l.qty; byCategory[p.category].margin += o.materialsCost ? (l.price - cost) * l.qty : 0;
      byProduct[p.sku] ||= { sku: p.sku, name: p.name, category: p.category, image: p.colors[0]?.images[0] || p.images?.[0], units: 0, revenue: 0 };
      byProduct[p.sku].units += l.qty; byProduct[p.sku].revenue += l.price * l.qty;
      if (l.size !== 'OS') sizeCurve[l.size] = (sizeCurve[l.size] || 0) + l.qty;
      byColor[l.color] = (byColor[l.color] || 0) + l.qty;
    }
    const onHandByProduct = {};
    for (const s of db.stock) { const v = by(db.variants, 'sku', s.sku); if (!v) continue; onHandByProduct[v.productSku] = (onHandByProduct[v.productSku] || 0) + s.onHand; }
    const products = Object.values(byProduct).map(p => ({ ...p, onHand: onHandByProduct[p.sku] || 0, sellThrough: Math.round((p.units / (p.units + (onHandByProduct[p.sku] || 0))) * 100), weeksCover: p.units ? +(((onHandByProduct[p.sku] || 0) / (p.units / (days / 7)))).toFixed(1) : null })).sort((a, b) => b.revenue - a.revenue);
    const returnsReasons = {};
    for (const r of db.returns) returnsReasons[r.reason] = (returnsReasons[r.reason] || 0) + 1;
    const revenue = net.reduce((a, o) => a + o.total - o.shipping, 0);
    const costed = Object.values(byCategory).reduce((a, c) => a + (c.costed || 0), 0), kept = Object.values(byCategory).reduce((a, c) => a + c.margin, 0);
    res.json({
      days, revenue, orders: net.length, aov: net.length ? Math.round(revenue / net.length) : 0, grossMargin: costed ? Math.round((kept / costed) * 100) : null,
      cancelled: db.orders.filter(o => new Date(o.createdAt) >= since && o.status === 'cancelled').length,
      returned: sold.filter(o => o.status === 'returned').length,
      byChannel: group(o => o.channel), bySource: group(o => o.source), byCampaign: group(o => o.campaign || 'none').filter(x => x.key !== 'none'),
      byPayment: group(o => o.payment), byArea: group(o => (o.area || 'Unknown')),
      byCategory: Object.values(byCategory).sort((a, b) => b.revenue - a.revenue),
      products, sizeCurve: Object.entries(sizeCurve).map(([size, units]) => ({ size, units })).sort((a, b) => (parseInt(a.size, 10) || 9999) - (parseInt(b.size, 10) || 9999)),
      byColor: Object.entries(byColor).map(([color, units]) => ({ color, units })).sort((a, b) => b.units - a.units).slice(0, 8),
      returnsReasons: Object.entries(returnsReasons).map(([reason, count]) => ({ reason, count })),
      repeatRate: (() => { const m = {}; for (const o of net) m[o.customerId] = (m[o.customerId] || 0) + 1; const v = Object.values(m); return v.length ? Math.round(v.filter(n => n > 1).length / v.length * 100) : 0; })(),
    });
  }));

  app.get('/api/admin/audit', wrap(async (_req, res) => res.json((await getDb()).audit.slice(0, 200))));
  app.get('/api/admin/settings', wrap(async (req, res) => {
    const db = await getDb();
    if (!FULL_ROLES.includes(req.user.role)) return res.json({ booking: db.settings.booking, deliveryZones: db.settings.deliveryZones, categories: db.settings.categories, tax: db.settings.tax });
    res.json({ ...db.settings, paymobSecrets: { secretKey: !!db.secrets?.paymob?.secretKey, hmacSecret: !!db.secrets?.paymob?.hmacSecret }, metaSecrets: { capiToken: !!db.secrets?.meta?.capiToken }, telegram: { chatId: db.secrets?.telegram?.chatId || '', botToken: !!db.secrets?.telegram?.botToken }, mail: { user: db.secrets?.mail?.user || '', on: !!db.secrets?.mail?.pass } });
  }));

  // Meta Conversions API token and the Telegram bot for order alerts. Secrets are never sent back.
  app.put('/api/admin/secrets/meta', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb();
    db.secrets ||= {}; db.secrets.meta ||= {};
    const tok = String(req.body?.capiToken ?? '').trim();
    if (req.body?.clear) delete db.secrets.meta.capiToken;
    else if (tok) { if (!/^[A-Za-z0-9_-]{40,400}$/.test(tok)) return res.status(400).json({ error: 'That does not look like a Conversions API token.' }); db.secrets.meta.capiToken = tok; }
    audit(db, req, 'tracking.capi_updated', db.secrets.meta.capiToken ? 'token saved' : 'token removed');
    await save();
    res.json({ capiToken: !!db.secrets.meta.capiToken });
  }));
  // The Gmail account that sends password codes. The app password is never sent back.
  app.put('/api/admin/secrets/mail', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb();
    const b = req.body || {};
    db.secrets ||= {};
    if (b.clear) db.secrets.mail = {};
    else {
      const user = String(b.user || '').trim().toLowerCase(), pass = String(b.pass || '').replace(/\s/g, '');
      if (!isEmail(user)) return res.status(400).json({ error: 'That email address does not look right.' });
      if (pass && !/^[a-z]{16}$/i.test(pass)) return res.status(400).json({ error: 'A Gmail app password is 16 letters. The normal Gmail password does not work here.' });
      if (!pass && (!db.secrets.mail?.pass || db.secrets.mail.user !== user)) return res.status(400).json({ error: 'Add the app password for this address.' });
      db.secrets.mail = { user, pass: pass || db.secrets.mail.pass };
    }
    audit(db, req, 'email.updated', db.secrets.mail.user || 'removed');
    const send = !b.clear && b.test ? mailer(db) : null, to = req.user.email || db.secrets.mail.user;
    await save();
    if (send) {
      try { await after(() => send(to, 'Rana Gaber: الإيميل شغال · Email works', 'أكواد تغيير كلمة السر هتتبعت من الإيميل ده.\n\nPassword codes will be sent from this address.\n\nRana Gaber')); }
      catch (e) { return res.status(502).json({ error: e.publicMessage }); }
    }
    res.json({ user: db.secrets.mail.user || '', on: !!db.secrets.mail.pass, to });
  }));
  app.put('/api/admin/secrets/telegram', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb();
    db.secrets ||= {}; db.secrets.telegram ||= {};
    const b = req.body || {};
    if (b.clear) db.secrets.telegram = {};
    else {
      if (b.botToken) { if (!/^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(String(b.botToken).trim())) return res.status(400).json({ error: 'That does not look like a Telegram bot token.' }); db.secrets.telegram.botToken = String(b.botToken).trim(); }
      if ('chatId' in b) { if (b.chatId && !/^-?\d{5,20}$/.test(String(b.chatId).trim())) return res.status(400).json({ error: 'The chat ID is a number.' }); db.secrets.telegram.chatId = String(b.chatId || '').trim(); }
    }
    audit(db, req, 'alerts.telegram_updated', db.secrets.telegram.botToken ? 'bot saved' : 'bot removed');
    await save();
    if (b.test && db.secrets.telegram.botToken && db.secrets.telegram.chatId) {
      try {
        const r = await fetch(`https://api.telegram.org/bot${db.secrets.telegram.botToken}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: db.secrets.telegram.chatId, text: 'Rana Gaber OS: order alerts are on.' }), signal: AbortSignal.timeout(6000) });
        if (!r.ok) return res.status(400).json({ error: 'Telegram did not accept the message. Check the token, and send /start to the bot first.' });
      } catch { return res.status(400).json({ error: 'Telegram could not be reached from the server.' }); }
    }
    res.json({ botToken: !!db.secrets.telegram.botToken, chatId: db.secrets.telegram.chatId || '' });
  }));
  // New orders since a time, for the alert in Rana Gaber OS.
  app.get('/api/admin/alerts', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb();
    const since = new Date(String(req.query.since || 0)).getTime() || 0;
    const fresh = db.orders.filter(o => new Date(o.createdAt).getTime() > since && o.channel === 'online').slice(-20);
    res.json({ now: new Date().toISOString(), orders: fresh.map(o => ({ id: o.id, total: o.total, customer: o.customer, fulfilment: o.fulfilment, payment: o.payment, createdAt: o.createdAt })), waiting: db.orders.filter(o => o.status === 'new').length });
  }));
  // The website sign-up list, newest first.
  app.get('/api/admin/subscribers', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb();
    res.json([...(db.subscribers || [])].reverse());
  }));

  // Paymob keys. The secret key and HMAC secret are kept apart from the
  // settings that the website reads, and are never sent back.
  app.put('/api/admin/payments/paymob', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb();
    const b = req.body || {};
    const card = db.settings.payments.card;
    for (const k of ['publicKey', 'integrationIds', 'apiBase', 'checkoutBase', 'siteUrl']) if (k in b) card[k] = String(b[k] || '').trim();
    if ('mode' in b) card.mode = b.mode === 'live' ? 'live' : 'test';
    db.secrets ||= {};
    db.secrets.paymob ||= {};
    if (b.secretKey) db.secrets.paymob.secretKey = String(b.secretKey).trim();
    if (b.hmacSecret) db.secrets.paymob.hmacSecret = String(b.hmacSecret).trim();
    card.apiBase ||= PAYMOB_DEFAULTS.apiBase;
    card.checkoutBase ||= PAYMOB_DEFAULTS.checkoutBase;
    const ready = !!(card.publicKey && card.integrationIds && db.secrets.paymob.secretKey && db.secrets.paymob.hmacSecret);
    card.connected = ready && b.enabled !== false;
    audit(db, req, 'payments.paymob_updated', `${card.mode} mode · ${card.connected ? 'on' : 'off'}`);
    await save();
    res.json({ ...card, ready });
  }));
  // Creates a 1 EGP test intention to check the keys (nothing is charged).
  app.post('/api/admin/payments/paymob/check', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb();
    const card = db.settings.payments.card;
    try {
      const fake = { id: 'CHECK', customer: 'Key Check', phone: '+201000000000', email: '', address: 'Rana Gaber', area: 'Egypt', total: 1, shipping: 0, lines: [{ name: 'Key check', color: '', size: 'OS', price: 1, qty: 1, sku: 'CHECK' }] };
      const site = (card.siteUrl || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
      const r = await createCheckout({ config: card, secrets: db.secrets?.paymob, order: fake, siteUrl: site });
      res.json({ ok: true, checkoutUrl: r.checkoutUrl });
    } catch (e) { res.status(400).json({ error: e.message }); }
  }));
  app.put('/api/admin/settings', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await getDb();
    for (const k of ['lowStock', 'deliveryFee', 'freeDeliveryOver', 'exchangeDays']) if (k in req.body) db.settings[k] = Number(req.body[k]);
    if (req.body.boutique) db.settings.boutique = { ...db.settings.boutique, ...req.body.boutique };
    if (Array.isArray(req.body.deliveryZones)) {
      db.settings.deliveryZones = req.body.deliveryZones.slice(0, 40).map(z => ({ area: clip(z.area, 60), ar: clip(z.ar, 60) || clip(z.area, 60), fee: z.fee === '' || z.fee == null ? null : Math.max(0, Math.min(5000, Math.round(Number(z.fee) || 0))), days: clip(z.days, 20) })).filter(z => z.area);
    }
    if (Array.isArray(req.body.promos)) {
      const seen = new Set();
      const list = [];
      for (const p of req.body.promos.slice(0, 100)) {
        const code = String(p.code || '').trim().toUpperCase();
        if (!/^[A-Z0-9-]{3,20}$/.test(code)) return res.status(400).json({ error: `Code “${p.code}” should be 3 to 20 letters, digits or -.` });
        if (seen.has(code)) return res.status(400).json({ error: `The code ${code} is listed twice.` });
        seen.add(code);
        const type = ['percent', 'amount', 'delivery'].includes(p.type) ? p.type : 'percent';
        const value = Number(p.value) || 0;
        if (type === 'percent' && (value < 1 || value > 90)) return res.status(400).json({ error: `${code}: a percentage from 1 to 90.` });
        if (type === 'amount' && (value < 1 || value > 50000)) return res.status(400).json({ error: `${code}: an amount in EGP.` });
        const old = (db.settings.promos || []).find(x => x.code === code);
        list.push({ code, type, value, minSubtotal: Math.max(0, Number(p.minSubtotal) || 0), starts: /^\d{4}-\d{2}-\d{2}$/.test(p.starts || '') ? p.starts : '', ends: /^\d{4}-\d{2}-\d{2}$/.test(p.ends || '') ? p.ends : '', maxUses: Math.max(0, Math.round(Number(p.maxUses) || 0)), used: old?.used || 0, active: p.active !== false, note: clip(p.note, 80) });
      }
      db.settings.promos = list;
    }
    if (req.body.tracking) {
      const t = req.body.tracking, clean = v => String(v || '').trim();
      const next = { metaPixel: clean(t.metaPixel), tiktokPixel: clean(t.tiktokPixel).toUpperCase(), ga4: clean(t.ga4).toUpperCase(), gtm: clean(t.gtm).toUpperCase(), metaVerify: clean(t.metaVerify), googleVerify: clean(t.googleVerify), metaTestCode: clean(t.metaTestCode).toUpperCase().slice(0, 20) };
      if (next.metaPixel && !/^\d{10,20}$/.test(next.metaPixel)) return res.status(400).json({ error: 'The Meta Pixel ID is a number of 10 to 20 digits.' });
      if (next.tiktokPixel && !/^[A-Z0-9]{10,30}$/.test(next.tiktokPixel)) return res.status(400).json({ error: 'The TikTok Pixel ID is 10 to 30 letters and digits.' });
      if (next.ga4 && !/^G-[A-Z0-9]{4,15}$/.test(next.ga4)) return res.status(400).json({ error: 'The Google Analytics ID starts with G-, like G-AB12CD34EF.' });
      if (next.gtm && !/^GTM-[A-Z0-9]{4,12}$/.test(next.gtm)) return res.status(400).json({ error: 'The Tag Manager ID starts with GTM-, like GTM-AB12CD3.' });
      if (next.metaVerify && !/^[a-z0-9]{10,64}$/i.test(next.metaVerify)) return res.status(400).json({ error: 'The Meta domain verification code is letters and digits only.' });
      if (next.googleVerify && !/^[A-Za-z0-9_-]{10,80}$/.test(next.googleVerify)) return res.status(400).json({ error: 'The Google verification code is letters, digits, - and _ only.' });
      db.settings.tracking = next;
    }
    audit(db, req, 'settings.updated', Object.keys(req.body).join(', '));
    await save();
    res.json(db.settings);
  }));


}
