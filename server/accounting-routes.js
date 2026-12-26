// API for accounts, invoices, supplier bills and payments, money in and out, and barcodes.
import {
  ensureAccounting, AccountingError, ACCOUNT_TYPES, account, cashAccounts, post, manualJournal, reverse, moneyDoc, addBill, invoiceOrder,
  trialBalance, profitAndLoss, balanceSheet, ledger, vatReport, aging, partyStatement, overview, balances, settleBills,
} from './accounting.js';

const r2 = n => Math.round((Number(n) || 0) * 100) / 100;

import { validEan } from './barcode.js';

export function mountAccounting(app, { wrap, getDb, save, audit, ownerOnly }) {
  const by = req => req.user?.name || 'staff';
  const fail = (res, e) => {
    if (e instanceof AccountingError) return res.status(400).json({ error: e.message });
    throw e;
  };
  const ready = async () => { const db = await getDb(); ensureAccounting(db); return db; };
  const range = q => ({ from: /^\d{4}-\d{2}-\d{2}$/.test(q.from || '') ? q.from : '', to: /^\d{4}-\d{2}-\d{2}$/.test(q.to || '') ? q.to : '' });

  /* ------------------------------------------------------------ overview and accounts */
  app.get('/api/admin/accounting/overview', wrap(async (_req, res) => {
    const db = await ready();
    await save();
    res.json(overview(db));
  }));

  app.get('/api/admin/accounting/accounts', wrap(async (_req, res) => {
    const db = await ready();
    const m = balances(db);
    res.json({ types: ACCOUNT_TYPES, accounts: db.accounts.map(a => { const x = m.get(a.code) || { d: 0, c: 0 }; const s = ['asset', 'cogs', 'expense'].includes(a.type) ? 1 : -1; return { ...a, balance: r2((x.d - x.c) * s) }; }).sort((a, b) => a.code.localeCompare(b.code)) });
  }));
  app.post('/api/admin/accounting/accounts', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready();
    const b = req.body || {};
    const code = String(b.code || '').trim();
    if (!/^\d{3,6}$/.test(code)) return res.status(400).json({ error: 'The account number is 3 to 6 digits.' });
    if (account(db, code)) return res.status(409).json({ error: 'That account number is taken.' });
    if (!ACCOUNT_TYPES[b.type]) return res.status(400).json({ error: 'Choose the account type.' });
    const name = String(b.name || '').trim().slice(0, 80);
    if (name.length < 2) return res.status(400).json({ error: 'Name the account.' });
    const a = { code, name, nameAr: String(b.nameAr || '').trim().slice(0, 80), type: b.type, role: b.cash ? 'cash' : '', system: false, active: true };
    db.accounts.push(a);
    audit(db, req, 'account.created', `${code} ${name}`);
    await save();
    res.status(201).json(a);
  }));
  app.patch('/api/admin/accounting/accounts/:code', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready();
    const a = account(db, req.params.code);
    if (!a) return res.status(404).json({ error: 'Not found' });
    const b = req.body || {};
    if (b.name !== undefined) { const n = String(b.name).trim().slice(0, 80); if (n.length < 2) return res.status(400).json({ error: 'Name the account.' }); a.name = n; }
    if (b.nameAr !== undefined) a.nameAr = String(b.nameAr).trim().slice(0, 80);
    if (b.active !== undefined) {
      if (a.system && b.active === false) return res.status(409).json({ error: 'The system uses this account; it cannot be switched off.' });
      a.active = !!b.active;
    }
    audit(db, req, 'account.updated', a.code);
    await save();
    res.json(a);
  }));

  /* ------------------------------------------------------------ journal */
  app.get('/api/admin/accounting/journal', wrap(async (req, res) => {
    const db = await ready();
    const { from, to } = range(req.query);
    const q = String(req.query.q || '').toLowerCase(), type = req.query.type || '', acct = req.query.account || '';
    const list = db.journal.filter(je => (!from || je.date.slice(0, 10) >= from) && (!to || je.date.slice(0, 10) <= to) && (!type || je.type === type) && (!acct || je.lines.some(l => l.a === acct)) && (!q || [je.id, je.ref, je.memo].join(' ').toLowerCase().includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    res.json({ total: list.length, entries: list.slice(0, Math.min(1000, Number(req.query.limit) || 300)) });
  }));
  app.post('/api/admin/accounting/journal', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready();
    try {
      const je = manualJournal(db, req.body || {}, by(req));
      audit(db, req, 'journal.posted', `${je.id} EGP ${je.total}`);
      await save();
      res.status(201).json(je);
    } catch (e) { fail(res, e); }
  }));
  app.post('/api/admin/accounting/journal/:id/reverse', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready();
    const je = db.journal.find(x => x.id === req.params.id);
    if (!je) return res.status(404).json({ error: 'Not found' });
    try {
      const r = reverse(db, je, by(req), String(req.body?.reason || '').slice(0, 120));
      audit(db, req, 'journal.reversed', `${je.id} by ${r.id}`);
      await save();
      res.status(201).json(r);
    } catch (e) { fail(res, e); }
  }));

  /* ------------------------------------------------------------ reports */
  app.get('/api/admin/accounting/reports/:kind', wrap(async (req, res) => {
    const db = await ready();
    const r = range(req.query);
    const k = req.params.kind;
    if (k === 'trial') return res.json(trialBalance(db, r));
    if (k === 'pnl') return res.json(profitAndLoss(db, r));
    if (k === 'balance') return res.json(balanceSheet(db, { to: r.to }));
    if (k === 'vat') return res.json(vatReport(db, r));
    if (k === 'receivables') return res.json(aging(db, 'clients'));
    if (k === 'payables') return res.json(aging(db, 'suppliers'));
    res.status(404).json({ error: 'Unknown report' });
  }));
  app.get('/api/admin/accounting/ledger/:code', wrap(async (req, res) => {
    const db = await ready();
    try { res.json(ledger(db, req.params.code, { ...range(req.query), party: req.query.party || '' })); } catch (e) { fail(res, e); }
  }));

  app.get('/api/admin/accounting/settings', wrap(async (_req, res) => {
    const db = await ready();
    res.json({ tax: db.settings.tax, accounting: db.settings.accounting, cash: cashAccounts(db) });
  }));
  app.put('/api/admin/accounting/settings', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready();
    const t = req.body?.tax || {}, a = req.body?.accounting || {};
    const tax = db.settings.tax;
    if (t.rate !== undefined) { const n = Number(t.rate); if (!(n >= 0 && n <= 30)) return res.status(400).json({ error: 'VAT rate must be between 0 and 30.' }); tax.rate = n; }
    if (t.inclusive !== undefined) tax.inclusive = !!t.inclusive;
    for (const k of ['registrationNo', 'legalName', 'legalNameAr', 'commercialRegister', 'address', 'addressAr', 'invoiceNote', 'invoiceNoteAr', 'phone']) if (t[k] !== undefined) tax[k] = String(t[k]).trim().slice(0, 200);
    if (a.lockDate !== undefined) {
      if (a.lockDate && !/^\d{4}-\d{2}-\d{2}$/.test(a.lockDate)) return res.status(400).json({ error: 'Choose a date.' });
      db.settings.accounting.lockDate = a.lockDate || '';
    }
    audit(db, req, 'accounting.settings', `VAT ${tax.rate}% ${tax.inclusive ? 'included' : 'added'} · closed to ${db.settings.accounting.lockDate || '—'}`);
    await save();
    res.json({ tax, accounting: db.settings.accounting });
  }));

  /* ------------------------------------------------------------ money in and out */
  app.get('/api/admin/money', wrap(async (req, res) => {
    const db = await ready();
    const kind = req.query.kind || '';
    res.json({ docs: db.money.filter(m => !kind || m.kind === kind).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 500), cash: cashAccounts(db), expenseAccounts: db.accounts.filter(a => a.active !== false && a.type === 'expense') });
  }));
  app.post('/api/admin/money/:kind', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready();
    try {
      const doc = moneyDoc(db, req.params.kind, req.body || {}, by(req));
      audit(db, req, `money.${req.params.kind}`, `${doc.id} EGP ${doc.amount ?? doc.total}`);
      await save();
      res.status(201).json(doc);
    } catch (e) { fail(res, e); }
  }));

  /* ------------------------------------------------------------ invoices and bills */
  app.get('/api/admin/invoices', wrap(async (req, res) => {
    const db = await ready();
    const kind = req.query.kind;
    const q = String(req.query.q || '').toLowerCase();
    const list = db.invoices.filter(i => (!kind || (kind === 'credit' ? i.kind === 'credit' : i.kind !== 'credit')) && (!q || [i.id, i.orderId, i.customer?.name, i.customer?.phone].join(' ').toLowerCase().includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    res.json({ total: list.length, invoices: list.slice(0, 500) });
  }));
  app.get('/api/admin/invoices/:id', wrap(async (req, res) => {
    const db = await ready();
    const i = db.invoices.find(x => x.id === req.params.id) || db.invoices.find(x => x.orderId === req.params.id && x.kind !== 'credit');
    if (!i) return res.status(404).json({ error: 'Not found' });
    res.json({ ...i, seller: { ...db.settings.tax, brand: db.settings.brand, logo: db.settings.logo || '', studio: db.settings.boutique } });
  }));
  // Issue the invoice for a completed order that has none (orders completed before invoices started).
  app.post('/api/admin/invoices/order/:orderId', wrap(async (req, res) => {
    const db = await ready();
    const o = db.orders.find(x => x.id === req.params.orderId);
    if (!o) return res.status(404).json({ error: 'Not found' });
    if (o.status !== 'completed') return res.status(409).json({ error: 'An invoice is issued once the order is completed.' });
    const inv = invoiceOrder(db, o, by(req), { name: req.body?.name, taxNo: req.body?.taxNo });
    audit(db, req, 'invoice.issued', `${inv.id} for ${o.id}`);
    await save();
    res.status(201).json(inv);
  }));

  app.get('/api/admin/bills', wrap(async (req, res) => {
    const db = await ready();
    res.json(db.bills.filter(b => !req.query.supplier || b.supplierId === req.query.supplier).sort((a, b) => b.date.localeCompare(a.date)));
  }));
  app.post('/api/admin/bills', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready();
    const b = req.body || {};
    try {
      const lines = (b.lines || []).map(l => {
        const acct = account(db, l.account || '1300');
        if (!acct || !['asset', 'expense', 'cogs'].includes(acct.type)) throw new AccountingError('Each line needs an expense or stock account.');
        const qty = Number(l.qty) || 1, unit = r2(l.unit);
        const net = r2(qty * unit);
        const vat = l.vat === undefined ? 0 : r2(l.vat);
        return { name: String(l.name || acct.name).slice(0, 120), qty, unit, net, vat, account: acct.code };
      }).filter(l => l.net > 0);
      const bill = addBill(db, { supplierId: b.supplierId, supplierRef: String(b.supplierRef || '').slice(0, 60), date: b.date ? new Date(b.date).toISOString() : undefined, dueDays: b.dueDays, memo: String(b.memo || '').slice(0, 200), lines, by: by(req) });
      settleBills(db, bill.supplierId);
      audit(db, req, 'bill.created', `${bill.id} ${bill.supplierName} EGP ${bill.total}`);
      await save();
      res.status(201).json(bill);
    } catch (e) { fail(res, e); }
  }));

  /* ------------------------------------------------------------ suppliers */
  app.get('/api/admin/suppliers/:id', wrap(async (req, res) => {
    const db = await ready();
    const s = db.suppliers.find(x => x.id === req.params.id);
    if (!s) return res.status(404).json({ error: 'Not found' });
    const st = partyStatement(db, 'supplier', s.id, range(req.query));
    res.json({
      supplier: s, balance: st.closing, statement: st,
      bills: db.bills.filter(b => b.supplierId === s.id).sort((a, b) => b.date.localeCompare(a.date)),
      payments: db.money.filter(m => m.kind === 'supplier_payment' && m.party === s.id).sort((a, b) => b.date.localeCompare(a.date)),
      orders: db.purchaseOrders.filter(p => p.supplierId === s.id),
    });
  }));
  app.patch('/api/admin/suppliers/:id', wrap(async (req, res) => {
    if (ownerOnly(req, res)) return;
    const db = await ready();
    const s = db.suppliers.find(x => x.id === req.params.id);
    if (!s) return res.status(404).json({ error: 'Not found' });
    const b = req.body || {};
    for (const k of ['name', 'country', 'terms', 'contact', 'phone', 'email', 'taxNo', 'address', 'notes']) if (b[k] !== undefined) s[k] = String(b[k]).trim().slice(0, 200);
    if (b.leadDays !== undefined) s.leadDays = Math.max(1, Number(b.leadDays) || 14);
    if (b.payDays !== undefined) s.payDays = Math.max(0, Number(b.payDays) || 0);
    if (b.vat !== undefined) s.vat = !!b.vat;
    if (Array.isArray(b.categories)) s.categories = b.categories;
    if (s.name.length < 2) return res.status(400).json({ error: 'Add the supplier name.' });
    audit(db, req, 'supplier.updated', s.id);
    await save();
    res.json(s);
  }));
  app.get('/api/admin/clients/:id/statement', wrap(async (req, res) => {
    const db = await ready();
    const id = req.params.id;
    res.json(partyStatement(db, id === 'courier' ? 'courier' : 'client', id, range(req.query)));
  }));

  /* ------------------------------------------------------------ barcodes */
  app.patch('/api/admin/barcodes/:sku', wrap(async (req, res) => {
    const db = await getDb();
    const v = db.variants.find(x => x.sku === req.params.sku);
    if (!v) return res.status(404).json({ error: 'Not found' });
    const code = String(req.body?.barcode || '').replace(/\s/g, '');
    if (!/^[0-9A-Za-z\-.]{4,32}$/.test(code)) return res.status(400).json({ error: 'A barcode is 4 to 32 letters or numbers.' });
    if (/^\d{13}$/.test(code) && !validEan(code)) return res.status(400).json({ error: 'This 13-digit barcode has a wrong check digit. Scan it again or check the number.' });
    const other = db.variants.find(x => x.barcode === code && x.sku !== v.sku);
    if (other) return res.status(409).json({ error: `This barcode is already on ${other.sku}.` });
    const was = v.barcode;
    v.barcode = code;
    audit(db, req, 'barcode.changed', `${v.sku} ${was || '—'} → ${code}`);
    await save();
    res.json({ sku: v.sku, barcode: v.barcode });
  }));

  return { ready };
}
