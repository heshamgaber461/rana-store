import { Fragment, useEffect, useState } from 'react';
import { ListChecks, LayoutGrid, ReceiptText, ScanLine, Flower2, Boxes, Scissors, CalendarDays, Truck, Undo2, Users, BarChart3, Megaphone, Settings as Cog, History, LogOut, Search, ExternalLink, Menu, X, Images, GalleryHorizontal, UserCog, KeyRound, Landmark, Wallet, FileText, Barcode as BarcodeIcon, Download, WifiOff, RefreshCw, Clock, FileSignature, CalendarClock, Vault, Lightbulb, Tags } from 'lucide-react';
import { api, asset, getToken, setToken, whenSignedOut } from '../lib/api.js';
import { Toast } from './ui.jsx';
import { Returns } from './ops.jsx';
import { Today, Orders, Calendar, Materials } from './studio.jsx';
import { Pos } from './till.jsx';
import { Shift, Quotes, Credit, Boxes as CashBoxes, Insights, Prices } from './shop.jsx';
import { Products, Stock, Purchasing } from './catalog.jsx';
import { Clients, Reports, Growth, Settings, Activity } from './insight.jsx';
import { Photos } from './photos.jsx';
import { Team, PasswordForm, ForgotPassword } from './team.jsx';
import { Website } from './website.jsx';
import { Accounting, Money, Invoices } from './books.jsx';
import { Labels } from './labels.jsx';
import { Helper, Ask } from './helper.jsx';
import { setupApp, useOnline, useQueue, syncSales, useInstall, forgetOfflineData } from './offline.js';
import { Modal } from './ui.jsx';
import { getLang, setLang, startArabic, loadNames } from './lang.js';
import './os.css';

const MODULES = [
  { g: 'Daily work', id: 'today', label: 'Today', icon: LayoutGrid, C: Today },
  { id: 'helper', label: 'To do', icon: ListChecks, C: Helper, all: true },
  { id: 'orders', label: 'Orders', icon: ReceiptText, C: Orders },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays, C: Calendar },
  { id: 'pos', label: 'Quick sale', icon: ScanLine, C: Pos },
  { id: 'customers', label: 'Clients', icon: Users, C: Clients },
  { g: 'Bouquets and materials', id: 'products', label: 'Products', icon: Flower2, C: Products },
  { id: 'materials', label: 'Materials', icon: Scissors, C: Materials },
  { id: 'purchasing', label: 'Purchasing', icon: Truck, C: Purchasing },
  { id: 'stock', label: 'Stock moves', icon: Boxes, C: Stock },
  { id: 'prices', label: 'Prices and Excel', icon: Tags, C: Prices },
  { id: 'labels', label: 'Barcode labels', icon: BarcodeIcon, C: Labels },
  { g: 'Money', id: 'boxes', label: 'Cash boxes', icon: Vault, C: CashBoxes },
  { id: 'money', label: 'Money in and out', icon: Wallet, C: Money },
  { id: 'invoices', label: 'Invoices', icon: FileText, C: Invoices },
  { id: 'shift', label: 'Shift and drawer', icon: Clock, C: Shift },
  { id: 'quotes', label: 'Quotes', icon: FileSignature, C: Quotes },
  { id: 'credit', label: 'Credit and installments', icon: CalendarClock, C: Credit },
  { id: 'returns', label: 'Returns', icon: Undo2, C: Returns },
  { id: 'accounting', label: 'Accounts', icon: Landmark, C: Accounting },
  { g: 'Growth', id: 'reports', label: 'Reports', icon: BarChart3, C: Reports },
  { id: 'insights', label: 'Analysis and advice', icon: Lightbulb, C: Insights },
  { id: 'growth', label: 'Campaigns', icon: Megaphone, C: Growth },
  { id: 'website', label: 'Online store', icon: GalleryHorizontal, C: Website },
  { id: 'photos', label: 'Photo library', icon: Images, C: Photos },
  { g: 'Management', id: 'settings', label: 'Settings', icon: Cog, C: Settings },
  { id: 'team', label: 'Team and logins', icon: UserCog, C: Team },
  { id: 'activity', label: 'Activity log', icon: History, C: Activity },
];

const ROLE_LABEL = { developer: 'Developer', owner: 'Owner', staff: 'Workshop team', sales: 'Bookings and sales', accountant: 'Accountant' };

export default function RanaOS({ route }) {
  const [me, setMe] = useState(undefined);
  const [toast, setToast] = useState(null);
  const [q, setQ] = useState('');
  const [pw, setPw] = useState(false);
  const [nav, setNav] = useState(false);
  useEffect(() => { setNav(false); }, [route]);
  useEffect(() => {
    if (!nav) return;
    const onKey = e => { if (e.key === 'Escape') setNav(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nav]);

  const online = useOnline();
  const queue = useQueue();
  const install = useInstall();
  const [howTo, setHowTo] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { setupApp(); }, []);
  useEffect(() => {
    whenSignedOut(() => setMe(null));
    if (!getToken()) { setMe(null); return; }
    // Without internet the app opens with the last signed-in account on this device.
    api('/auth/me').then(m => { setMe(m); try { localStorage.setItem('pl.os.me', JSON.stringify(m)); } catch { /* ignore */ } })
      .catch(e => { if (e.offline) { try { const m = JSON.parse(localStorage.getItem('pl.os.me') || 'null'); setMe(m || null); return; } catch { /* ignore */ } } setMe(null); });
  }, []);
  // Bouquet names in Arabic on every screen, before the first screen is drawn.
  const [named, setNamed] = useState(() => { try { return !!localStorage.getItem('rg.os.names'); } catch { return true; } });
  useEffect(() => { if (me?.user) loadNames(api).catch(() => {}).finally(() => setNamed(true)); }, [me]);
  // Sales made without internet upload as soon as the connection is back, and every 30 seconds.
  useEffect(() => {
    if (!me?.user || !online) return undefined;
    const go = () => syncSales().then(r => { if (r.sent) setToast({ msg: `${r.sent} offline sale${r.sent === 1 ? '' : 's'} uploaded`, kind: 'ok', at: Date.now() }); });
    go(); const t = setInterval(go, 30000);
    return () => clearInterval(t);
  }, [me, online]);
  // Keep a fresh copy of the main screens on this device, so they still open if the internet drops.
  useEffect(() => {
    if (!me?.access || !online) return undefined;
    const all = me.access.includes('*');
    const want = [['pos', '/admin/stock'], ['pos', '/admin/till'], ['pos', '/admin/till/clients'], ['orders', '/admin/stock'], ['orders', '/admin/till'], ['orders', '/admin/till/clients'], ['orders', '/admin/settings'], ['materials', '/admin/materials'], ['stock', '/admin/stock'], ['orders', '/admin/orders'], ['customers', '/admin/customers'], ['today', '/admin/summary'], ['invoices', '/admin/invoices?kind=sale&q=']].filter(([m]) => all || me.access.includes(m)).map(([, u]) => u);
    const warm = () => [...new Set(want)].forEach(u => api(u).catch(() => { /* next time */ }));
    const first = setTimeout(warm, 4000), t = setInterval(warm, 10 * 60e3);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [me, online]);
  useEffect(() => {
    document.title = 'رانا جابر · الإدارة';
    if (getLang() === 'ar') return startArabic();
    document.documentElement.dir = 'ltr'; document.documentElement.lang = 'en';
  }, []);
  // New website orders: a sound, a desktop notification and a toast, checked every 30 seconds (owner accounts).
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    if (!me?.user || !['owner', 'developer'].includes(me.user.role)) return;
    let since = new Date().toISOString(), stop = false;
    try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch { /* not supported */ }
    const ding = () => { try { const a = new (window.AudioContext || window.webkitAudioContext)(); const o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.setValueAtTime(0.15, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.6); o.start(); o.stop(a.currentTime + 0.6); } catch { /* no audio */ } };
    const check = async () => {
      try {
        const r = await api(`/admin/alerts?since=${encodeURIComponent(since)}`);
        if (stop) return;
        since = r.now; setWaiting(r.waiting);
        for (const o of r.orders) {
          ding();
          setToast({ msg: `New order ${o.id} · EGP ${o.total.toLocaleString('en-US')} · ${o.customer}`, kind: 'ok', at: Date.now() });
          try { if (Notification.permission === 'granted') new Notification(`New order ${o.id}`, { body: `EGP ${o.total.toLocaleString('en-US')} · ${o.customer} · ${o.fulfilment}` }); } catch { /* not supported */ }
        }
      } catch { /* offline: try again next time */ }
    };
    check(); const t = setInterval(check, 30000);
    return () => { stop = true; clearInterval(t); };
  }, [me]);
  useEffect(() => { document.title = waiting ? `(${waiting}) رانا جابر` : 'رانا جابر · الإدارة'; }, [waiting]);

  if (me === undefined || (me && !named)) return <div className="os-boot">رانا جابر</div>;
  if (!me) return <SignIn onIn={d => { setToken(d.token); setMe(d); if (!/^#\/os\/./.test(window.location.hash)) window.location.hash = '#/os/today'; }} />;
  const user = me.user;
  // Leaving with a shift open: keep it for the next sign-in, or count the drawer and close it.
  const leave = async () => {
    if (me.access.includes('*') || me.access.includes('shift')) { try { const d = await api('/admin/shift'); if (d.shift) { setLeaving(true); return; } } catch { /* offline: just sign out */ } }
    signOut();
  };
  const signOut = async () => {
    if (queue.length && !window.confirm(`${queue.length} sales made without internet are still waiting to upload from this device. Sign out anyway? They stay on this device and upload after the next sign-in.`)) return;
    try { await api('/auth/logout', { method: 'POST' }); } catch { /* already out */ }
    forgetOfflineData(); try { localStorage.removeItem('pl.os.me'); } catch { /* ignore */ }
    setToken(''); setMe(null);
  };
  const notify = (msg, kind = 'ok') => setToast({ msg, kind, at: Date.now() });
  if (user.mustChange) return <FirstPassword me={me} onDone={u => setMe({ ...me, user: u })} signOut={signOut} />;

  const session = { access: { [user.role]: me.access } };
  const access = session.access[user.role] || [];
  const allowed = MODULES.filter(m => m.all || access.includes('*') || access.includes(m.id));
  const id = route.split('/').filter(Boolean)[0] || 'today';
  const mod = allowed.find(m => m.id === id) || allowed[0];
  const search = e => {
    e.preventDefault();
    const s = q.trim();
    if (!s) return;
    if (/^RG-\d{4,}/i.test(s)) window.location.hash = `#/os/orders/${s.toUpperCase()}`;
    else if (/^INV-/i.test(s)) window.location.hash = `#/os/invoices/sales/${s.toUpperCase()}`;
    else if (/^CN-/i.test(s)) window.location.hash = `#/os/invoices/credit/${s.toUpperCase()}`;
    else if (/^BILL-/i.test(s)) window.location.hash = `#/os/invoices/bills/${s.toUpperCase()}`;
    else if (/^JE-/i.test(s)) window.location.hash = `#/os/accounting/journal/${s.toUpperCase()}`;
    else if (/^\d{8,14}$/.test(s)) window.location.hash = `#/os/labels`;
    else if (/^[WEFKB]-?\d{2,3}$/i.test(s)) window.location.hash = `#/os/products/${s.toUpperCase().replace(/^([A-Z])-?/, '$1-')}`;
    else window.location.hash = `#/os/customers/${encodeURIComponent(s)}`;
    setQ('');
  };

  return (
    <div className={`os ${nav ? 'os-nav-open' : ''}`}>
      <div className="os-scrim" onClick={() => setNav(false)} aria-hidden />
      <aside className="os-rail">
        <div className="os-rail-head">
          <a className="os-brand" href="#/os/today"><span data-notr>رانا جابر</span></a>
          <button className="os-ibtn os-rail-close" aria-label="Close menu" onClick={() => setNav(false)}><X size={18} /></button>
        </div>
        <nav>
          {allowed.map((m, i) => { const I = m.icon, all = MODULES.indexOf(m), g = MODULES.slice(0, all + 1).filter(x => x.g).at(-1)?.g, was = i && MODULES.slice(0, MODULES.indexOf(allowed[i - 1]) + 1).filter(x => x.g).at(-1)?.g; return <Fragment key={m.id}>{g !== was && <em className="os-rail-g">{g}</em>}<a key={m.id} href={`#/os/${m.id}`} className={m.id === mod.id ? 'on' : ''}><I size={17} strokeWidth={1.6} /><span>{m.label}</span></a></Fragment>; })}
        </nav>
        <div className="os-rail-foot">
          {install.can && <button className="os-rail-install" onClick={() => (install.prompt ? install.prompt() : setHowTo(true))}><Download size={15} /> <span>Install the app</span></button>}
          <a href="#/" target="_blank" rel="noreferrer"><ExternalLink size={15} /> <span>View storefront</span></a>
        </div>
      </aside>
      <div className="os-main">
        <header className="os-top">
          <button className="os-ibtn os-menu-btn" aria-label="Menu" onClick={() => setNav(true)}><Menu size={20} /></button>
          <a className="os-brand os-brand-dark os-top-brand" href="#/os/today"><span data-notr>رانا جابر</span></a>
          <form className="os-search" onSubmit={search}>
            <Search size={16} />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Order, invoice, SKU or client name" />
            <kbd className="os-hide-m">Enter</kbd>
          </form>
          <div className="os-top-r">
            {install.can && <button className="os-btn os-btn-sm os-install" onClick={() => (install.prompt ? install.prompt() : setHowTo(true))}><Download size={14} /> <span>Install app</span></button>}
            
            <LangSwitch />
            <button className="os-user" title="Change my password" onClick={() => setPw(true)}><i className="os-avatar">{(user.name || user.username).slice(0, 1).toUpperCase()}</i><span><b>{user.name}</b><small>{ROLE_LABEL[user.role]} · {user.username}</small></span></button>
            <button className="os-ibtn" title="Sign out or switch cashier" onClick={leave}><LogOut size={16} /></button>
          </div>
        </header>
        {(!online || queue.length > 0) && (
          <div className={`os-netbar ${online ? 'sync' : 'off'}`}>
            {online ? <RefreshCw size={15} /> : <WifiOff size={15} />}
            <span>{online ? `Uploading ${queue.length} sale${queue.length === 1 ? '' : 's'} made without internet` : 'No internet. The till keeps selling; other screens show the last data they loaded.'}</span>
            {!online && queue.length > 0 && <b>{queue.length} waiting</b>}
            {online && queue.some(q => q.error) && <em>{queue.find(q => q.error).error}</em>}
          </div>
        )}
        <main className="os-page" key={`${mod.id}`}>
          <mod.C route={route.split('/').filter(Boolean).slice(1)} notify={notify} user={user} />
        </main>
      </div>
      <Ask notify={notify} />
      {pw && <PasswordForm user={user} close={() => setPw(false)} notify={notify} onSaved={u => setMe({ ...me, user: u })} />}
      {leaving && <Modal title="Your shift is open" onClose={() => setLeaving(false)}><div className="os-choices">
        <button onClick={() => { setLeaving(false); signOut(); }}><b>Sign out and keep the shift open</b><small>At the next sign-in you carry on the same shift and the same drawer.</small></button>
        <button onClick={() => { setLeaving(false); window.location.hash = '#/os/shift'; }}><b>Close the shift</b><small>Count the drawer and print the report. A shift closed by mistake can be carried on.</small></button>
      </div></Modal>}
      {howTo && (
        <Modal title="Install Rana Gaber on this iPhone or iPad" onClose={() => setHowTo(false)} actions={<button className="os-btn" onClick={() => setHowTo(false)}>Done</button>}>
          <ol className="os-steps">
            <li>Open this page in <b>Safari</b>.</li>
            <li>Tap the <b>Share</b> button (the square with an arrow).</li>
            <li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li>
          </ol>
          <p className="os-muted os-small">Rana Gaber then opens from its own icon, full screen, like any app.</p>
        </Modal>
      )}
      {toast && <Toast key={toast.at} msg={toast.msg} kind={toast.kind} onDone={() => setToast(null)} />}
    </div>
  );
}

function SignIn({ onIn }) {
  const [f, setF] = useState({ username: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const submit = async e => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { onIn(await api('/auth/login', { method: 'POST', body: f })); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  };
  if (forgot) return (
    <div className="os-signin">
      <div className="os-signin-art"><img src={asset('/images/catalog/k-08.webp')} alt="" /><p>Orders, materials, money and the online store in one place.</p></div>
      <div className="os-signin-card">
        <span className="os-brand os-brand-dark"><span data-notr>رانا جابر</span></span>
        <LangSwitch />
        <ForgotPassword username={f.username} back={username => { setF({ username, password: '' }); setErr(''); setForgot(false); }} />
      </div>
    </div>
  );
  return (
    <div className="os-signin">
      <div className="os-signin-art"><img src={asset('/images/catalog/k-08.webp')} alt="" /><p>Orders, materials, money and the online store in one place.</p></div>
      <form className="os-signin-card" onSubmit={submit}>
        <span className="os-brand os-brand-dark"><span data-notr>رانا جابر</span></span>
        <LangSwitch />
        <h1>Sign in</h1>
        <p className="os-muted">Use your username or email, and your password.</p>
        <label className="os-field"><span>Username or email</span><input className="os-input" autoCapitalize="none" autoFocus autoComplete="username" value={f.username} onChange={e => setF({ ...f, username: e.target.value })} /></label>
        <label className="os-field"><span>Password</span><input className="os-input" type="password" autoComplete="current-password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></label>
        {err && <p className="os-error">{err}</p>}
        <button className="os-btn os-btn-lg" disabled={busy || !f.username || !f.password}>{busy ? 'Signing in' : 'Sign in'}</button>
        <button type="button" className="os-link" onClick={() => setForgot(true)}><KeyRound size={14} /> Forgot your password?</button>
      </form>
    </div>
  );
}

function FirstPassword({ me, onDone, signOut }) {
  return (
    <div className="os-signin">
      <div className="os-signin-art"><img src={asset('/images/catalog/k-08.webp')} alt="" /><p>Orders, materials, money and the online store in one place.</p></div>
      <div className="os-signin-card">
        <span className="os-brand os-brand-dark"><span data-notr>رانا جابر</span></span>
        <h1>Set your password</h1>
        <p className="os-muted">Welcome, {me.user.name}. Choose a password only you know before you start.</p>
        <PasswordForm inline onSaved={onDone} />
        <button className="os-link" onClick={signOut}><KeyRound size={14} /> Sign out</button>
      </div>
    </div>
  );
}

// Shown as the other language's name, so it reads the same in both.
function LangSwitch() {
  const ar = getLang() === 'ar';
  return <button type="button" className="os-lang" data-notr onClick={() => setLang(ar ? 'en' : 'ar')} title={ar ? 'English' : 'عربي'}>{ar ? 'English' : 'عربي'}</button>;
}
