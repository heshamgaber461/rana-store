import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, ShoppingBag, X, Menu, ArrowLeft, ArrowRight, Minus, Plus, Check, Copy, Phone } from 'lucide-react';
import { api, egp, asset, pic, small } from '../lib/api.js';
import { navigate } from '../lib/nav.js';
import { initTracking, track, choice, choose, hasTags } from '../lib/track.js';
import { SITE, splitUrl, resolve, withLang, cleanHref, seoFor, productPath, intro } from '../lib/seo.js';
import { T, CATEGORIES, TONES, STYLES, EVENTS, STAGES, SERVER_AR } from '../lib/i18n.js';
import { navLink, fill, withPrices } from '../lib/content.js';
import { canHold, cut } from './cut.js';
import Slider from './Slider.jsx';
import { useRide, RideBox, RideButtons, RideNote, priceOf, pointName, pointPlace } from './Ride.jsx';
import './store.css';

const Mirror = lazy(() => import('./Mirror.jsx'));
// The bouquets come inside the page, or from the last visit when that is newer, and are then refreshed.
const firstData = initial => {
  if (initial) return initial;
  let page = null; try { page = JSON.parse(document.getElementById('cat').textContent); } catch { /* none */ }
  const kept = read('rg.cat', null);
  return kept?.at > (page?.built || 0) && kept.d?.products?.length ? kept.d : page;
};

/* ------------------------------------------------------------------ small things */
let LANG = 'en';
const h = path => withLang(LANG, cleanHref(path));
const go = path => navigate(h(path));
const nf = n => Number(n).toLocaleString(LANG === 'ar' ? 'ar-EG' : 'en-US');
const money = n => egp(n, LANG);
const said = m => (LANG === 'ar' ? SERVER_AR[m] || m : m);
const nameOf = p => (LANG === 'ar' ? p.nameAr || p.name : p.name);
const lineOf = p => (LANG === 'ar' ? p.lineAr || p.line : p.line);
const by = (list, id) => list.find(x => x.id === id);
const cairoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
const addDays = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const daysTo = d => Math.round((Date.parse(`${d}T12:00:00Z`) - Date.parse(`${cairoToday()}T12:00:00Z`)) / 864e5);
const longDate = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(LANG === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const telHref = num => `tel:+2${String(num || '').replace(/\D/g, '')}`;
const numbers = v => String(v || '').split(/[\/،,]+/).map(x => x.trim()).filter(Boolean);   // one box may hold several numbers
const waHref = (num, text = '') => `https://wa.me/${String(num || '').replace(/\D/g, '').replace(/^0/, '20')}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const depositFor = (n, b) => Math.round(n * (b?.depositPct ?? 100) / 100);

// Can this date be booked? ok, soon, full, past, or nothing chosen yet.
function dateState(d, b) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return '';
  const n = daysTo(d);
  if (n < 0) return 'past';
  if (n < (b?.leadDays ?? 0)) return 'soon';
  return (b?.closed || []).includes(d) ? 'full' : 'ok';
}
const Wa = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.200Zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8s-.4-.1-.6.1-.6.8-.8 1-.3.200-.5.100a6.700 6.700 0 0 1-3.300-2.900c-.3-.4.2-.4.700-1.300.1-.2 0-.3 0-.4l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.300A2.900 2.900 0 0 0 6.800 10c0 1.300.9 2.500 1 2.700s1.800 2.800 4.500 3.900c1.700.7 2.300.8 3.100.6.500 0 1.500-.6 1.700-1.200s.2-1.100.2-1.200-.300-.200-.500-.3Z" /></svg>;
const Fwd = ({ size = 18 }) => (LANG === 'ar' ? <ArrowLeft size={size} strokeWidth={1.6} /> : <ArrowRight size={size} strokeWidth={1.6} />);

// The panel that carries the money and the date.
const Tag = ({ children, className = '' }) => <div className={`tag ${className}`}>{children}</div>;
const U = () => ({ h, money, nameOf, lineOf, said });

function useHead(url, data) {
  useEffect(() => {
    if (!data) return;
    const m = seoFor(url, data), hd = document.head;
    document.title = m.title;
    const meta = (a, k, v) => { let el = hd.querySelector(`meta[${a}="${k}"]`); if (!v) { el?.remove(); return; } if (!el) { el = document.createElement('meta'); el.setAttribute(a, k); hd.appendChild(el); } el.setAttribute('content', v); };
    meta('name', 'description', m.description); meta('name', 'robots', m.robots); meta('property', 'og:title', m.title); meta('property', 'og:description', m.description); meta('property', 'og:image', m.image); meta('property', 'og:url', m.canonical);
    hd.querySelectorAll('link[rel=canonical], link[rel=alternate][hreflang], script[data-seo]').forEach(el => el.remove());
    for (const [hl, href] of Object.entries(m.alternates || {})) { const l = document.createElement('link'); l.rel = 'alternate'; l.hreflang = hl; l.href = href; hd.appendChild(l); }
    if (m.canonical) { const l = document.createElement('link'); l.rel = 'canonical'; l.href = m.canonical; hd.appendChild(l); }
    if (m.jsonld) { const s = document.createElement('script'); s.type = 'application/ld+json'; s.dataset.seo = '1'; s.textContent = JSON.stringify(m.jsonld); hd.appendChild(s); }
  }, [url, data]);
}

// Keeps the keyboard inside a sheet, closes it with Escape and gives the focus back.
function Sheet({ label, onClose, className = '', children }) {
  const ref = useRef(null);
  useEffect(() => {
    const back = document.activeElement, el = ref.current;
    const items = () => [...el.querySelectorAll('a[href],button:not(:disabled),input,select,textarea')];
    (el.querySelector('[data-first]') || items()[0])?.focus();
    const key = e => { if (e.key === 'Escape') onClose(); if (e.key !== 'Tab') return; const a = items(); if (!a.length) return; if (e.shiftKey && document.activeElement === a[0]) { e.preventDefault(); a.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === a.at(-1)) { e.preventDefault(); a[0].focus(); } };
    document.addEventListener('keydown', key); document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; back?.focus?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="veil" onMouseDown={e => e.target === e.currentTarget && onClose()}><div ref={ref} role="dialog" aria-modal="true" aria-label={label} className={`sheet ${className}`}>{children}</div></div>;
}

/* ------------------------------------------------------------------ store */
export default function Store({ url, initial }) {
  const { lang, path, query } = splitUrl(url);
  LANG = lang;
  const t = T[lang];
  const [data, setData] = useState(() => firstData(initial));
  const [down, setDown] = useState(false);
  const [bag, setBag] = useState(() => read('rg.bag', []));
  const [day, setDay] = useState(() => { const d = read('rg.day', ''); return d && daysTo(d) >= 0 ? d : ''; });
  const [open, setOpen] = useState('');
  const refresh = useCallback(() => { setDown(false); return api('/catalog').then(d => { setData(d); keep('rg.cat', { at: Date.now(), d }); }).catch(() => setDown(true)); }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);
  useEffect(() => keep('rg.bag', bag), [bag]);
  useEffect(() => keep('rg.day', day), [day]);
  useEffect(() => { setOpen(''); }, [url]);
  useHead(url, data);
  // The order page never loads ad or analytics tags: its address holds the client's private key.
  const priv = path.startsWith('/order/');
  // '?' until the browser is read, so the ready-made page and the first screen are the same.
  const [agreed, setAgreed] = useState('?');
  useEffect(() => { setAgreed(choice()); }, []);
  const tags = !!data && hasTags(data.settings?.tracking), answer = yes => { choose(yes); setAgreed(yes ? 'yes' : 'no'); };
  useEffect(() => { if (data?.settings?.tracking && !priv) initTracking(data.settings.tracking); }, [data, priv, agreed]);
  const seen = useRef('');
  useEffect(() => { if (data && !priv && seen.current !== path) { seen.current = path; setTimeout(() => track('PageView'), 0); } }, [path, data]);

  const ctx = useMemo(() => {
    const products = data?.products || [], s = data?.settings || {};
    return { t, lang, products, settings: s, booking: withPrices(data?.booking || { depositPct: 100, leadDays: 3, closed: [] }, products), cats: (s.categories || CATEGORIES).filter(c => c.visible !== false), pages: s.pages || [], tel: s.boutique?.phone || '01110355674', wa: s.boutique?.whatsapp || s.boutique?.phone || '01094789280' };
  }, [data, lang, t]);
  Object.assign(ctx, { day, setDay });
  const lines = bag.map(x => ({ ...x, p: ctx.products.find(p => p.variants[0]?.sku === x.sku) })).filter(x => x.p);
  const add = (p, note) => {
    const sku = p.variants[0].sku;
    track('AddToCart', { value: p.price, items: [{ id: sku, qty: 1, price: p.price, name: p.name }] });
    setBag(b => (b.some(x => x.sku === sku) ? b.map(x => (x.sku === sku ? { ...x, note: note || x.note } : x)) : [...b, { sku, qty: 1, note }]));
    setOpen('bag');
  };
  const setQty = (sku, q) => setBag(b => (q < 1 ? b.filter(x => x.sku !== sku) : b.map(x => (x.sku === sku ? { ...x, qty: Math.min(50, q) } : x))));
  const count = lines.reduce((a, x) => a + x.qty, 0);
  const r = resolve(path, ctx.cats, ctx.pages), site = ctx.settings.site;
  const links = (site?.nav || []).filter(x => x.on !== false).map(x => { const l = navLink(x, { cats: ctx.cats, pages: ctx.pages, t, lang }); return l && { ...x, ...l }; }).filter(Boolean);
  const product = r.page === 'product' && ctx.products.find(p => p.slug === r.slug);
  const swap = () => navigate(withLang(lang === 'ar' ? 'en' : 'ar', path) + (url.includes('?') ? `?${url.split('?')[1]}` : ''));

  let page;
  if (down && !data) page = <div className="wrap blank"><p>{t.down}</p><p className="row"><button className="btn" onClick={refresh}>{t.retry}</button><a className="btn ghost" href={waHref(ctx.wa)}>{t.wa}</a></p></div>;
  else if (!data) page = <div className="wrap blank" role="status"><p className="wait">{t.loading}</p></div>;
  else if (r.page === 'home') page = <Home ctx={ctx} />;
  else if (r.page === 'list') page = <List key={r.cat} ctx={ctx} cat={r.cat} query={query} path={path} />;
  else if (product) page = <Product key={product.sku} p={product} ctx={ctx} add={add} />;
  else if (r.page === 'mirror') { const b = ctx.products.find(p => p.sku === String(query.b || '').toUpperCase()), s = { title: T.en.mirTitle, titleAr: T.ar.mirTitle }; page = <Suspense fallback={<div className="wrap blank"><p className="wait">{t.loading}</p></div>}><Mirror key={query.b || 'm'} full ctx={ctx} u={U()} first={canHold(b) ? b : undefined} title={canHold(b) ? nameOf(b) : lang === 'ar' ? s.titleAr : s.title} text={canHold(b) ? lineOf(b) : t.mirText} /></Suspense>; }
  else if (r.page === 'checkout') page = <Checkout ctx={ctx} lines={lines} setQty={setQty} done={o => { setBag([]); if (o.checkoutUrl) window.location.href = o.checkoutUrl; else window.location.assign(h(`/order/${o.id}?k=${o.key}`)); }} />;
  else if (r.page === 'order') page = <Order key={r.id} id={r.id} k={query.k} ctx={ctx} />;
  else if (r.page === 'track') page = <Track ctx={ctx} />;
  else if (r.page === 'content') page = <Content pg={by(ctx.pages, r.id)} ctx={ctx} />;
  else page = <div className="wrap blank"><h1>{t.notFound}</h1><a className="btn" href={h('/bouquets')}>{t.all}</a></div>;

  return (
    <div className="st">
      <a className="skip" href="#main">{lang === 'ar' ? 'روحي للمحتوى' : 'Skip to content'}</a>
      {site?.announce?.on !== false && site?.announce?.items?.length > 0 && <Announce key={lang} items={site.announce.items.map(x => fill(x[lang] || x.en, ctx.booking, lang))} seconds={site.announce.seconds} />}
      <header className="head"><div className="wrap head-in">
        <button className="ico only-m" aria-label={t.menu} onClick={() => setOpen('menu')}><Menu size={22} strokeWidth={1.5} /></button>
        <Brand ctx={ctx} />
        <nav className="nav" aria-label={t.menu}><a href={h('/mirror')} aria-current={path === '/mirror' ? 'page' : undefined}>{t.mirror}</a>{links.filter(x => x.desktop).map(x => <A key={x.id} x={x} on={x.href === path} />)}</nav>
        <div className="head-end">
          <button className="ico" aria-label={t.search} onClick={() => setOpen('search')}><Search size={20} strokeWidth={1.6} /></button>
          <a className="tel" href={telHref(ctx.tel)} aria-label={`${t.callUs} ${ctx.tel}`} onClick={() => track('Contact')}><Phone size={16} strokeWidth={1.6} /><bdi>{ctx.tel}</bdi></a>
          <button className={`lang ${lang === 'ar' ? '' : 'ar'}`} onClick={swap} lang={lang === 'ar' ? 'en' : 'ar'} aria-label={t.lang} title={t.lang}>{lang === 'ar' ? 'EN' : 'ع'}</button>
          <button className="bagbtn" aria-label={`${t.bag}: ${count}`} onClick={() => setOpen('bag')}><ShoppingBag size={19} strokeWidth={1.6} /><span>{t.bag}</span><b>{nf(count)}</b></button>
        </div>
      </div></header>
      <main id="main">{page}</main>
      <Footer ctx={ctx} site={site} cookies={tags && !priv ? () => setAgreed('') : null} />
      {tags && !priv && agreed === '' && <section className="ck" aria-label={t.ckName}><p>{t.ckText} <a href={h('/help/privacy')}>{t.ckMore}</a></p><div><button className="btn ghost" onClick={() => answer(false)}>{t.ckNo}</button><button className="btn" onClick={() => answer(true)}>{t.ckYes}</button></div></section>}
      {open === 'menu' && <Sheet label={t.menu} className="menu" onClose={() => setOpen('')}><button className="ico x" aria-label={t.close} onClick={() => setOpen('')}><X size={22} /></button><a href={h('/mirror')}>{t.mirror}</a>{links.map(x => <A key={x.id} x={x} />)}<Social site={site} /></Sheet>}
      {open === 'search' && <SearchSheet ctx={ctx} close={() => setOpen('')} />}
      {open === 'bag' && <Bag ctx={ctx} lines={lines} setQty={setQty} close={() => setOpen('')} />}
    </div>
  );
}

const A = ({ x, on }) => (x.external ? <a href={x.href} target="_blank" rel="noopener">{x.label}</a> : <a href={h(x.href)} aria-current={on ? 'page' : undefined}>{x.label}</a>);
function Brand({ ctx, full }) {
  return <a className="brand" href={h('/')}><img src={ctx.settings.logo ? asset(ctx.settings.logo) : full ? '/images/brand/logo-full.webp' : '/images/brand/logo.webp'} alt={LANG === 'ar' ? 'رانا جابر، بتاعت الورد' : 'Rana Gaber'} {...(ctx.settings.logo ? {} : full ? { width: 292, height: 520, loading: 'lazy' } : { width: 150, height: 240 })} />{!full && !ctx.settings.logo && <b>{LANG === 'ar' ? 'رانا جابر' : 'Rana Gaber'}</b>}</a>;
}
function Announce({ items, seconds = 5 }) {
  const [i, setI] = useState(0);
  useEffect(() => { if (items.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined; const id = setInterval(() => setI(x => (x + 1) % items.length), seconds * 1000); return () => clearInterval(id); }, [items.length, seconds]);
  return <p className="announce"><span key={i}>{items[i % items.length]}</span></p>;
}

/* ------------------------------------------------------------------ the date */
function DateCheck({ ctx, id, note = true }) {
  const { t, booking, day, setDay, wa } = ctx, s = dateState(day, booking);
  return (
    <div className="dc">
      <label htmlFor={id}>{t.dateAsk}</label>
      <input id={id} type="date" value={day} min={cairoToday()} max={addDays(cairoToday(), 730)} onChange={e => setDay(e.target.value)} />
      {note && <p className={`dc-say ${s}`} role="status">{!s ? t.dateHint : s === 'ok' ? <><Check size={16} /> {t.dateOk(nf(daysTo(day)))}</> : s === 'past' ? t.datePast : <>{s === 'soon' ? t.dateSoon : t.dateFull} <a href={waHref(wa, `${longDate(day)}`)} target="_blank" rel="noopener">{t.wa}</a></>}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ home */
function Home({ ctx }) {
  const { t, lang, products, cats, booking, settings } = ctx;
  const L = (o, k) => (lang === 'ar' ? o[`${k}Ar`] || o[k] : o[k]);
  const picks = products.filter(p => p.collection === 'pick').slice(0, 8), mine = c => products.filter(p => p.category === c.id || p.also?.includes(c.id));
  const tones = TONES.map(x => ({ ...x, n: products.filter(p => p.tones?.includes(x.id)).length })).filter(x => x.n);
  const faq = by(ctx.pages, 'faq'), eg = products.find(p => p.sku === 'W-01') || products[0];
  const B = {
    banner: settings.banner?.length > 0 && <Slider key="banner" slides={settings.banner} seconds={settings.bannerSeconds} lang={lang} h={h} next={t.next} prev={t.prev} />,
    categories: <section key="categories" className="wrap sec"><h2>{t.occasions}</h2><div className="occ">{cats.map(c => { const list = mine(c), img = c.image || list[0]?.colors[0].images[0], own = products.find(p => p.colors[0].images[0] === img && canHold(p)); return list.length > 0 && <a key={c.id} href={h(`/${c.id}`)}><span className="occ-p"><img src={own ? cut(own) : small(img)} className={own ? '' : 'flat'} alt={own ? lineOf(own) : ''} loading="lazy" /></span><b>{c[lang]}</b><span>{t.from} {money(Math.min(...list.map(p => p.price)))}</span></a>; })}</div></section>,
    picks: picks.length > 0 && <section key="picks" className="wrap sec"><div className="sec-h"><h2>{t.picks}</h2><a className="more" href={h('/bouquets')}>{t.seeAll} <Fwd size={16} /></a></div><div className="grid">{picks.map(p => <Card key={p.sku} p={p} t={t} />)}</div></section>,
    brides: <section key="brides" className="wrap sec brides"><h2>{t.brides}</h2><ul>{['sea', 'tulips', 'night'].map(k => <li key={k}><img src={`/images/brand/bride-${k}.webp`} alt={t.brideAlt} width="640" height="800" loading="lazy" /></li>)}</ul></section>,
    mirror: <section key="mirror" className="wrap sec"><div className="tryit"><h2>{t.mirTitle}</h2><a className="btn light" href={h('/mirror')}>{t.mirror}</a></div></section>,
    tones: <section key="tones" className="wrap sec tones"><div><h2>{t.tones}</h2></div><ul>{tones.map(x => <li key={x.id}><a href={h(`/bouquets?tone=${x.id}`)}><i style={{ background: x.hex }} /><span>{x[lang]}</span><small>{nf(x.n)}</small></a></li>)}</ul></section>,
    how: <section key="how" className="how"><div className="wrap"><h2>{t.how}</h2><ol>{t.steps.map(([a, b], i) => <li key={i}><b>{nf(i + 1)}</b><h3>{a}</h3><p>{fill(b, booking, lang)}</p></li>)}</ol>{eg && booking.depositPct < 100 && <p className="eg"><b>{t.example}</b> {t.exampleLine(money(eg.price), money(depositFor(eg.price, booking)), money(eg.price - depositFor(eg.price, booking)))}</p>}</div></section>,
    faq: faq && <section key="faq" className="wrap sec faq"><h2>{t.faq}</h2><div><Questions list={faq.blocks.filter(b => b.type === 'question').slice(0, 5)} ctx={ctx} /></div></section>,
    contact: <section key="contact" className="ask"><div className="wrap"><div><h2>{t.contactTitle}</h2><p>{t.contactText}</p></div><a className="btn light" href={waHref(ctx.wa)} target="_blank" rel="noopener" onClick={() => track('Contact')}><Wa /> {t.wa}</a><a className="btn line" href={telHref(ctx.wa)} onClick={() => track('Contact')}><Phone size={17} /> <bdi>{ctx.wa}</bdi></a></div></section>,
  };
  return (settings.home || Object.keys(B).map(id => ({ id, on: true }))).filter(b => b.on).map(b => B[b.id]);
}
const Questions = ({ list, ctx }) => list.map(b => <details key={b.id}><summary>{fill(b[ctx.lang] || b.en, ctx.booking, ctx.lang)}</summary><p>{fill(ctx.lang === 'ar' ? b.arText || b.enText : b.enText, ctx.booking, ctx.lang)}</p></details>);

/* ------------------------------------------------------------------ list */
function Card({ p, eager }) {
  const [a, b] = p.colors[0].images;
  return (
    <a className="card" href={h(productPath(p.slug))}>
      <span className="card-pic"><img {...pic(a, '(max-width: 800px) 50vw, 25vw')} alt={lineOf(p)} loading={eager ? 'eager' : 'lazy'} width="760" height="950" />{b && <img className="b" {...pic(b, '(max-width: 800px) 50vw, 25vw')} alt="" loading="lazy" />}</span>
      <span className="card-n">{nameOf(p)}</span>
      <span className="card-f"><b>{money(p.price)}</b><small>{p.sku}</small></span>
    </a>
  );
}
function List({ ctx, cat, query, path }) {
  const { t, lang, products, cats } = ctx;
  const f = { tone: TONES.some(x => x.id === query.tone) ? query.tone : '', style: STYLES.some(x => x.id === query.style) ? query.style : '', sort: t.sorts[query.sort] ? query.sort : 'pick' };
  const url = (over, base = path) => { const q = Object.entries({ ...f, ...over }).filter(([k, v]) => v && !(k === 'sort' && v === 'pick')).map(([k, v]) => `${k}=${v}`).join('&'); return h(base) + (q ? `?${q}` : ''); };
  const inCat = products.filter(p => !cat || p.category === cat || p.also?.includes(cat));
  const list = inCat.filter(p => (!f.tone || p.tones?.includes(f.tone)) && (!f.style || p.style === f.style));
  if (f.sort !== 'pick') list.sort((a, b) => (f.sort === 'low' ? a.price - b.price : b.price - a.price));
  const set = over => { const y = window.scrollY; navigate(url(over), { replace: true }); window.scrollTo({ top: y, behavior: 'instant' }); };
  const c = by(cats, cat), own = c?.desc?.[lang];
  return (
    <div className="wrap list">
      <div className="list-h"><h1>{c ? c[lang] : t.all}</h1>{own && <p>{own}</p>}</div>
      <nav className="tabs" aria-label={t.occasion}><a href={url({}, '/bouquets')} aria-current={!cat ? 'page' : undefined}>{t.all}</a>{cats.map(x => <a key={x.id} href={url({}, `/${x.id}`)} aria-current={x.id === cat ? 'page' : undefined}>{x[lang]}</a>)}</nav>
      <div className="filters">
        <div className="f-tones" role="group" aria-label={t.tone}>{TONES.filter(x => x.id === f.tone || inCat.some(p => p.tones?.includes(x.id))).map(x => <button key={x.id} aria-pressed={f.tone === x.id} onClick={() => set({ tone: f.tone === x.id ? '' : x.id })}><i style={{ background: x.hex }} />{x[lang]}</button>)}</div>
        <label>{t.style}<select value={f.style} onChange={e => set({ style: e.target.value })}><option value="">{lang === 'ar' ? 'الكل' : 'All'}</option>{STYLES.map(x => <option key={x.id} value={x.id}>{x[lang]}</option>)}</select></label>
        <label>{t.sort}<select value={f.sort} onChange={e => set({ sort: e.target.value })}>{Object.entries(t.sorts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      {list.length ? <div className="grid">{list.map((p, i) => <Card key={p.sku} p={p} eager={i < 4} />)}</div> : <div className="blank"><p>{t.none}</p><button className="btn" onClick={() => set({ tone: '', style: '' })}>{t.clear}</button></div>}
    </div>
  );
}

/* ------------------------------------------------------------------ product */
function Product({ p, ctx, add }) {
  const { t, lang, booking, products, wa } = ctx, imgs = p.colors[0].images;
  const [i, setI] = useState(0), [note, setNote] = useState(''), dep = depositFor(p.price, booking), rel = products.filter(x => x.category === p.category && x.sku !== p.sku);
  const start = Math.max(0, products.filter(x => x.category === p.category).findIndex(x => x.sku === p.sku)), more = [...rel.slice(start), ...rel.slice(0, start)].slice(0, 4);
  useEffect(() => { track('ViewContent', { value: p.price, items: [{ id: p.variants[0].sku, qty: 1, price: p.price, name: p.name }] }); }, [p]);
  const cat = by(ctx.cats, p.category);
  return (
    <>
      <div className="wrap pd">
        <div className="pd-art">
          <img key={imgs[i]} className={i ? 'real' : ''} {...pic(imgs[i], '(max-width: 900px) 100vw, 55vw')} alt={`${nameOf(p)}، ${lineOf(p)}`} />
          {imgs.length > 1 && <div className="pd-th" role="group">{imgs.map((src, k) => <button key={src} aria-pressed={i === k} onClick={() => setI(k)}><img src={small(src)} alt="" /><span>{k ? `${t.real}${k > 1 ? ` ${nf(k)}` : ''}` : t.photo}</span></button>)}</div>}
        </div>
        <div className="pd-say">
          <p className="crumb"><a href={h('/bouquets')}>{t.shop}</a>{cat && <> / <a href={h(`/${cat.id}`)}>{cat[lang]}</a></>}</p>
          <h1>{nameOf(p)}</h1>
          <p className="pd-line">{lineOf(p)}</p>
          <Tag className="pd-tag"><p className="pd-price"><b>{money(p.price)}</b><span>{t.code} <bdi>{p.sku}</bdi></span></p>{booking.depositPct >= 100 ? <p className="pd-pay">{t.payAll}</p> : <dl><div><dt>{t.depositNow}</dt><dd>{money(dep)}</dd></div><div><dt>{t.restLater}</dt><dd>{money(p.price - dep)}</dd></div></dl>}</Tag>
          <DateCheck ctx={ctx} id="pd-day" />
          <label className="fld">{t.note}<textarea rows="2" maxLength="200" value={note} placeholder={t.notePh} onChange={e => setNote(e.target.value)} /></label>
          <button className="btn big" onClick={() => add(p, note.trim())}>{t.reserve}</button>{canHold(p) && <a className="btn big ghost" href={h(`/mirror?b=${p.sku}`)}>{t.holdIt}</a>}
          <a className="btn ghost big" href={waHref(wa, `${t.askText(nameOf(p), p.sku)}\n${SITE}${h(productPath(p.slug))}`)} target="_blank" rel="noopener" onClick={() => track('Contact')}><Wa /> {t.ask}</a>
          <dl className="spec"><div><dt>{t.kind}</dt><dd>{by(STYLES, p.style)?.[lang]}</dd></div><div><dt>{t.tone}</dt><dd>{(p.tones || []).map(x => by(TONES, x)?.[lang]).filter(Boolean).join(lang === 'ar' ? '، ' : ', ')}</dd></div>{p.material && <div><dt>{t.material}</dt><dd>{lang === 'ar' ? p.materialAr || p.material : p.material}</dd></div>}<div><dt>{t.made}</dt><dd>{fill(t.madeText, booking, lang)}</dd></div></dl>
        </div>
      </div>
      {more.length > 0 && <section className="wrap sec"><h2>{t.more}</h2><div className="grid">{more.map(x => <Card key={x.sku} p={x} />)}</div></section>}
    </>
  );
}

/* ------------------------------------------------------------------ picks */
function LineRow({ x, t, setQty }) {
  return <li className="ln"><img src={small(x.p.colors[0].images[0])} alt="" /><div><a href={h(productPath(x.p.slug))}>{nameOf(x.p)}</a><small>{x.p.sku}</small>{x.note && <small>{x.note}</small>}<span className="qty"><button aria-label={x.qty > 1 ? '−' : t.remove} onClick={() => setQty(x.sku, x.qty - 1)}><Minus size={15} /></button><b>{nf(x.qty)}</b><button aria-label="+" onClick={() => setQty(x.sku, x.qty + 1)}><Plus size={15} /></button><button className="rm" onClick={() => setQty(x.sku, 0)}>{t.remove}</button></span></div><b>{money(x.p.price * x.qty)}</b></li>;
}
function Bag({ ctx, lines, setQty, close }) {
  const { t, booking, settings } = ctx, sub = lines.reduce((a, x) => a + x.p.price * x.qty, 0), dep = depositFor(sub, booking);
  return (
    <Sheet label={t.bag} className="bag" onClose={close}>
      <div className="sheet-h"><h2>{t.bag}</h2><button className="ico" aria-label={t.close} onClick={close}><X size={22} /></button></div>
      {!lines.length ? <div className="blank"><p>{t.empty}</p><a className="btn" href={h('/bouquets')}>{t.all}</a></div> : <>
        <ul className="lns">{lines.map(x => <LineRow key={x.sku} x={x} t={t} setQty={setQty} />)}</ul>
        <div className="sheet-f"><dl className="sum"><div><dt>{t.subtotal}</dt><dd>{money(sub)}</dd></div><div className="hi"><dt>{t.payNow}</dt><dd>{money(dep)}</dd></div>{dep < sub && <div><dt>{t.rest}</dt><dd>{money(sub - dep)}</dd></div>}</dl>{settings.ride?.on && <p className="hint">{t.payDriver}</p>}<a className="btn big" data-first href={h('/checkout')}>{t.checkout}</a><button className="link" onClick={close}>{t.keep}</button></div>
      </>}
    </Sheet>
  );
}
function SearchSheet({ ctx, close }) {
  const { t, products, cats, lang } = ctx, [q, setQ] = useState('');
  const norm = s => String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[-\s]+/g, ' ');
  const words = norm(q).trim().split(' ').filter(Boolean);
  const hay = p => norm([p.sku, p.sku.replace('-', ''), p.name, p.nameAr, p.line, p.lineAr, by(cats, p.category)?.ar, by(cats, p.category)?.en, ...(p.tones || []).flatMap(x => [by(TONES, x)?.ar, by(TONES, x)?.en])].join(' '));
  const hit = words.length ? products.filter(p => words.every(w => hay(p).includes(w))).slice(0, 12) : [];
  return <Sheet label={t.search} className="find" onClose={close}><div className="sheet-h"><input type="search" data-first value={q} onChange={e => setQ(e.target.value)} aria-label={t.search} placeholder={lang === 'ar' ? 'توليب، أحمر، W-07' : 'tulip, red, W-07'} /><button className="ico" aria-label={t.close} onClick={close}><X size={22} /></button></div>{words.length > 0 && (hit.length ? <div className="grid">{hit.map(p => <Card key={p.sku} p={p} />)}</div> : <p className="blank">{t.none}</p>)}</Sheet>;
}

/* ------------------------------------------------------------------ booking */
function Checkout({ ctx, lines, setQty, done }) {
  const { t, lang, booking, settings, day, setDay, wa } = ctx;
  const saved = read('rg.me', {});
  const [f, setF] = useState({ eventType: '', fulfilment: 'delivery', name: '', phone: '', area: '', address: '', from: 'cairo', cardText: '', note: '', ...saved });
  const cardOn = !!settings.payments?.card?.connected, ways = [...new Set((settings.payTo || []).map(a => a.method))], kinds = [...(ways.length ? ways : ['instapay']), ...(cardOn ? ['card'] : [])];
  const [pay, setPay] = useState(kinds[0]), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [code, setCode] = useState(''), [promo, setPromo] = useState(null);
  const car = settings.ride?.on ? settings.ride : null, ride = useRide(U(), t), tooFar = id => !!ride.r?.from.find(x => x.id === id)?.far,
    want = car && (by(car.points, f.from) || car.points[0]), from = want && f.fulfilment === 'delivery' && tooFar(want.id) ? car.points.find(p => !tooFar(p.id)) || want : want, fare = ride.r?.from.find(x => x.id === from?.id);
  const price = () => { if (!f.address.trim() && !f.area) { setErr(e => ({ ...e, address: t.required })); return; } const z = (settings.deliveryZones || []).find(x => x.area === f.area); ride.ask({ address: f.address, area: z?.ar || f.area }); };
  const ref = useRef(Math.random().toString(36).slice(2) + Date.now().toString(36)), form = useRef(null);
  const set = (k, v) => { if (k === 'address' || k === 'area') ride.setR(null); setF(x => ({ ...x, [k]: v })); setErr(e => ({ ...e, [k]: undefined, all: undefined })); };
  const sub = lines.reduce((a, x) => a + x.p.price * x.qty, 0), zones = settings.deliveryZones || [], zone = zones.find(z => z.area === f.area);
  const off = promo?.discount || 0, ship = f.fulfilment === 'pickup' || promo?.freeDelivery || car ? 0 : zone && zone.fee != null && zone.fee !== '' ? Number(zone.fee) : null, dep = depositFor(sub - off, booking), state = dateState(day, booking);
  useEffect(() => { if (lines.length) track('InitiateCheckout', { value: sub, items: lines.map(x => ({ id: x.sku, qty: x.qty, price: x.p.price, name: x.p.name })) }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPromo(null); }, [sub, f.fulfilment]);
  if (!lines.length) return <div className="wrap blank"><h1>{t.coTitle}</h1><p>{t.empty}</p><a className="btn" href={h('/bouquets')}>{t.all}</a></div>;
  const applyCode = async () => { try { setPromo(await api('/promo', { method: 'POST', body: { code, subtotal: sub, fulfilment: f.fulfilment } })); setErr(e => ({ ...e, promo: undefined })); } catch (e) { setPromo(null); setErr(x => ({ ...x, promo: said(e.message) })); } };
  const send = async e => {
    e.preventDefault();
    const bad = {};
    if (!day) bad.eventDate = t.required; else if (state === 'past') bad.eventDate = t.datePast; else if (state === 'soon') bad.eventDate = t.dateSoon; else if (state === 'full') bad.eventDate = t.dateFull;
    if (!f.eventType) bad.eventType = t.required;
    if (f.name.trim().length < 2) bad.name = t.required;
    if (!/^(\+?20|0)?1[0125]\d{8}$/.test(f.phone.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[\s-]/g, ''))) bad.phone = lang === 'ar' ? SERVER_AR['Please enter an Egyptian mobile number, like 010 1234 5678.'] : 'Please enter an Egyptian mobile number, like 010 1234 5678.';
    if (f.fulfilment === 'delivery') { if (!f.area) bad.area = t.required; else if (zone?.off) bad.area = t.noZoneText; if (ride.r && ride.r.from.every(x => x.far)) bad.address = t.noZoneText; else if (f.address.trim().length < 5) bad.address = t.required; }
    setErr(bad);
    if (Object.keys(bad).length) { setTimeout(() => form.current?.querySelector('[aria-invalid=true]')?.focus(), 0); return; }
    setBusy(true);
    const { name, phone, area, address } = f; keep('rg.me', { name, phone, area, address });
    let utm = {}; try { utm = JSON.parse(sessionStorage.getItem('rg.utm') || '{}'); } catch { /* none */ }
    const ck = n => document.cookie.match(new RegExp(`(?:^|; )${n}=([^;]*)`))?.[1];
    try {
      const o = await api('/orders', { method: 'POST', body: { ref: ref.current, lines: lines.map(x => ({ sku: x.sku, qty: x.qty, note: x.note })), customer: { name, phone, area: f.fulfilment === 'delivery' ? area : '', address: f.fulfilment === 'delivery' ? address : '', email: f.email }, fulfilment: f.fulfilment, eventDate: day, eventType: f.eventType, cardText: f.cardText, note: f.note, payment: pay, ...(car ? { ride: { from: from.id, ...(f.fulfilment === 'delivery' && ride.r ? { lat: ride.r.lat, lng: ride.r.lng, place: ride.r.place } : {}) } } : {}), promo: promo?.code, source: utm.source || 'website', campaign: utm.campaign, browser: { fbp: ck('_fbp'), fbc: ck('_fbc'), yes: choice() === 'yes' } } });
      track('Purchase', { value: o.total, eventId: o.id, items: lines.map(x => ({ id: x.sku, qty: x.qty, price: x.p.price, name: x.p.name })) });
      done(o);
    } catch (x) { setBusy(false); const k = x.data?.field; setErr({ [k && k !== 'promo' ? k : 'all']: said(x.message) }); }
  };
  const In = ({ k }) => (err[k] ? <em id={`e-${k}`} role="alert">{err[k]}</em> : null);
  const at = k => ({ value: f[k] || '', onChange: e => set(k, e.target.value), 'aria-invalid': !!err[k], 'aria-describedby': err[k] ? `e-${k}` : undefined });
  return (
    <form className="wrap co" onSubmit={send} ref={form} noValidate>
      <h1>{t.coTitle}</h1>
      <div className="co-main">
        <fieldset><legend>{t.coWhen}</legend>
          <label className="fld">{t.coDate}<input type="date" value={day} min={cairoToday()} max={addDays(cairoToday(), 730)} aria-invalid={!!err.eventDate} onChange={e => { setDay(e.target.value); setErr(x => ({ ...x, eventDate: undefined })); }} />{err.eventDate ? In({ k: 'eventDate' }) : state === 'ok' ? <small className="good"><Check size={14} /> {longDate(day)}</small> : (state === 'soon' || state === 'full') && <small>{state === 'soon' ? t.dateSoon : t.dateFull} <a href={waHref(wa)} target="_blank" rel="noopener">{t.wa}</a></small>}</label>
          <label className="fld">{t.coType}<select {...at('eventType')}><option value="">—</option>{EVENTS.map(x => <option key={x.id} value={x.id}>{x[lang]}</option>)}</select>{In({ k: 'eventType' })}</label>
        </fieldset>
        <fieldset><legend>{t.coHow}</legend>
          <div className="pick2">{['delivery', 'pickup'].map(k => <label key={k}><input type="radio" name="how" checked={f.fulfilment === k} onChange={() => set('fulfilment', k)} />{k === 'delivery' ? t.deliver : t.pickup}</label>)}</div>
          {f.fulfilment === 'pickup' ? !car && <p className="hint full">{t.pickupText}</p> : <>
            <label className="fld">{t.gov}<select {...at('area')} autoComplete="address-level1"><option value="">{t.govPick}</option>{[...zones].sort((a, b) => !!a.off - !!b.off).map(z => <option key={z.area} value={z.area} disabled={!!z.off}>{lang === 'ar' ? z.ar || z.area : z.area}{z.off ? ` · ${t.noZone}` : ''}{!z.off && !car && z.fee != null && z.fee !== '' ? ` · ${money(z.fee)}` : ''}</option>)}</select>{In({ k: 'area' })}</label>
            <label className="fld full">{car ? t.addressMap : t.address}<input {...at('address')} autoComplete="street-address" placeholder={car ? t.ridePh : undefined} />{In({ k: 'address' })}</label>{car && <div className="full"><b className="q">{t.rideTitle}</b><RideButtons ride={ride} t={t} go={price} /></div>}</>}
          {car && <div className="full from" role="radiogroup" aria-label={f.fulfilment === 'pickup' ? t.whereTake : t.where}><b className="q">{f.fulfilment === 'pickup' ? t.whereTake : t.where}</b>{car.points.map(p => <label key={p.id}><input type="radio" name="from" disabled={f.fulfilment === 'delivery' && tooFar(p.id)} checked={from.id === p.id} onChange={() => set('from', p.id)} /><span><b>{pointName(p, lang)}</b><small>{pointPlace(p, lang)}</small></span>{f.fulfilment === 'delivery' && ride.r && <em>{priceOf(ride.r.from.find(x => x.id === p.id), U(), t)}</em>}</label>)}</div>}
          {car && (f.fulfilment === 'pickup' ? <p className="hint full">{t.pickupTime}</p> : ride.r ? <RideNote ride={ride} t={t} /> : <p className="hint full">{t.payDriver}</p>)}
        </fieldset>
        <fieldset><legend>{t.you}</legend>
          <label className="fld">{t.name}<input {...at('name')} autoComplete="name" />{In({ k: 'name' })}</label>
          <label className="fld">{t.phone}<input {...at('phone')} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="01012345678" />{In({ k: 'phone' })}</label>
          <label className="fld full">{t.card}<input {...at('cardText')} maxLength="200" /></label>
          <label className="fld full">{t.notes}<textarea rows="3" {...at('note')} maxLength="600" /></label>
        </fieldset>
        <fieldset><legend>{t.payBy}</legend>
          {kinds.length === 1 ? <p className="full one"><b>{t.pays[kinds[0]]}</b></p> : <div className="pick2">{kinds.map(k => <label key={k}><input type="radio" name="pay" checked={pay === k} onChange={() => setPay(k)} />{t.pays[k]}</label>)}</div>}
          {pay !== 'card' && <p className="hint full">{t.payNote}</p>}
        </fieldset>
      </div>
      <aside className="co-side">
        <ul className="lns">{lines.map(x => <LineRow key={x.sku} x={x} t={t} setQty={setQty} />)}</ul>
        {settings.hasPromos && <div className="promo"><input aria-label={t.promo} placeholder={t.promo} value={code} onChange={e => setCode(e.target.value)} /><button type="button" className="btn ghost" disabled={!code.trim()} onClick={applyCode}>{t.apply}</button>{In({ k: 'promo' })}</div>}
        <dl className="sum"><div><dt>{t.subtotal}</dt><dd>{money(sub)}</dd></div>{off > 0 && <div><dt>{t.discount}</dt><dd>−{money(off)}</dd></div>}{car ? f.fulfilment === 'delivery' && <div><dt>{t.rideRow}</dt><dd>{fare ? priceOf(fare, U(), t) : t.rideLater}</dd></div> : <div><dt>{t.delivery}</dt><dd>{f.fulfilment === 'pickup' ? '—' : ship === null ? t.tbd : ship ? money(ship) : t.free}</dd></div>}<div className="hi"><dt>{t.payNow}</dt><dd>{money(dep)}</dd></div>{(dep < sub - off || !car) && <div><dt>{t.rest}</dt><dd>{money(sub - off - dep + (ship || 0))}{ship === null && <small> {t.plusDelivery}</small>}</dd></div>}</dl>
        {err.all && <p className="oops" role="alert">{err.all}</p>}
        <button className="btn big" disabled={busy}>{busy ? t.placing : t.place}</button>
        {ctx.pages.some(p => p.id === 'returns' && p.visible !== false) && <p className={day && daysTo(day) <= 3 ? 'hint close' : 'hint'}>{day && daysTo(day) <= 3 ? t.backClose : t.backOk} <a href={h('/help/returns')} target="_blank" rel="noopener">{t.backMore}</a></p>}
        <p className="hint">{t.agree} <a href={h('/help/booking')} target="_blank" rel="noopener">{t.terms}</a>.</p>
      </aside>
    </form>
  );
}

/* ------------------------------------------------------------------ the order page */
const PATH = ['new', 'confirmed', 'making', 'packed', 'out_for_delivery', 'completed'];
function Order({ id, k, ctx }) {
  const { t, lang, wa, settings } = ctx, [o, setO] = useState(null), [err, setErr] = useState(''), [cp, setCp] = useState('');
  useEffect(() => { const load = () => api(`/orders/${encodeURIComponent(id)}/status?k=${encodeURIComponent(k || '')}`).then(setO).catch(e => setErr(said(e.message))); load(); const i = setInterval(load, 60000); return () => clearInterval(i); }, [id, k]);
  if (err && !o) return <div className="wrap blank"><h1>{err}</h1><a className="btn" href={h('/track')}>{t.track}</a></div>;
  if (!o) return <div className="wrap blank"><p className="wait">{t.loading}</p></div>;
  const steps = PATH.filter(s => !(o.fulfilment === 'pickup' && s === 'out_for_delivery')), now = steps.indexOf(o.status), due = Math.max(0, o.depositDue - o.paid), accts = settings.payTo || [], want = accts.filter(a => a.method === o.payment), show = want.length ? want : accts;
  const copy = async v => { try { await navigator.clipboard.writeText(v); setCp(v); setTimeout(() => setCp(''), 1800); } catch { /* she can select it */ } };
  return (
    <div className="wrap od">
      <div className="od-a">
        <h1>{o.status === 'new' ? t.doneTitle(o.customer) : STAGES[o.status]?.[lang]}</h1>
        {o.status === 'new' && due > 0 && <p className="lead">{t.doneText}</p>}
        <Tag className="od-tag"><p><span>{t.orderNo}</span><b><bdi>{o.id}</bdi></b></p><p><span>{by(EVENTS, o.eventType)?.[lang]}</span><b>{longDate(o.eventDate)}</b></p>{due > 0 && o.status !== 'cancelled' && <p className="od-due"><span>{t.payNow}</span><b>{money(due)}</b></p>}</Tag>
        {due > 0 && o.status !== 'cancelled' && <div className="pay">
          {o.payment === 'card' && o.paymentStatus === 'awaiting' ? <p>{t.cardGo}</p> : show.length ? <><h2>{t.payTo}</h2>{show.map(a => <p key={a.number} className="acct"><span>{lang === 'ar' ? a.nameAr : a.name}</span><bdi>{a.number}</bdi><button onClick={() => copy(a.number)}>{cp === a.number ? <><Check size={15} /> {t.copied}</> : <><Copy size={15} /> {t.copy}</>}</button></p>)}</> : <p>{t.payAsk}</p>}
          <a className="btn big" href={waHref(wa, show.length ? t.proofText(o.id, money(due)) : t.askPay(o.id))} target="_blank" rel="noopener"><Wa /> {show.length ? t.sendProof : t.wa}</a>
        </div>}
        <p className="hint">{t.keepLink}</p>
      </div>
      <div className="od-b">
        {o.status === 'cancelled' ? <p className="oops">{STAGES.cancelled[lang]}</p> : <ol className="stages">{steps.map((s, i) => <li key={s} className={i < now || o.status === 'completed' ? 'done' : i === now ? 'now' : ''} aria-current={i === now ? 'step' : undefined}><i />{STAGES[s][lang]}</li>)}</ol>}
        <ul className="lns">{o.lines.map((l, i) => <li key={i} className="ln">{l.image && <img src={small(l.image)} alt="" />}<div><span>{nameOf(l)}</span><small>{l.sku}{l.qty > 1 ? ` × ${nf(l.qty)}` : ''}</small></div><b>{money(l.price * l.qty)}</b></li>)}</ul>
        <dl className="sum">{o.discount > 0 && <div><dt>{t.discount}</dt><dd>−{money(o.discount)}</dd></div>}{o.ride ? o.fulfilment === 'delivery' && <div><dt>{t.rideRow}</dt><dd>{o.ride.low || o.ride.far ? priceOf(o.ride, U(), t) : t.rideLater}</dd></div> : o.fulfilment === 'delivery' && <div><dt>{t.delivery}</dt><dd>{o.shippingTbd ? t.tbd : o.shipping ? money(o.shipping) : t.free}</dd></div>}<div><dt>{t.total}</dt><dd>{money(o.total)}{o.shippingTbd && <small> {t.plusDelivery}</small>}</dd></div><div><dt>{t.paid}</dt><dd>{money(o.paid)}</dd></div><div className="hi"><dt>{t.left}</dt><dd>{money(o.remaining)}</dd></div></dl>
        {o.ride && (() => { const p = by(settings.ride?.points || [], o.ride.from); return p && <p className="hint">{o.fulfilment === 'pickup' ? t.takeFrom : t.sendFrom} <b>{pointName(p, lang)}</b>: {pointPlace(p, lang)}. {o.fulfilment === 'pickup' ? t.pickupTime : t.rideNote}</p>; })()}
      </div>
    </div>
  );
}
function Track({ ctx }) {
  const { t } = ctx, [f, setF] = useState({ id: '', phone: '' }), [err, setErr] = useState('');
  return <div className="wrap narrow"><h1>{t.trTitle}</h1><p className="lead">{t.trText}</p><form onSubmit={async e => { e.preventDefault(); setErr(''); try { const o = await api('/orders/track', { method: 'POST', body: f }); window.location.assign(h(`/order/${o.id}?k=${o.key}`)); } catch (x) { setErr(said(x.message)); } }}><label className="fld">{t.orderNo}<input dir="ltr" placeholder="RG-1001" value={f.id} onChange={e => setF({ ...f, id: e.target.value })} required /></label><label className="fld">{t.phone}<input dir="ltr" type="tel" inputMode="tel" placeholder="01012345678" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} required /></label>{err && <p className="oops" role="alert">{err}</p>}<button className="btn big">{t.trGo}</button></form></div>;
}

/* ------------------------------------------------------------------ pages and footer */
function Content({ pg, ctx }) {
  const { lang, booking } = ctx, tx = b => fill(b[lang] || b.en, booking, lang);
  return <article className="wrap narrow doc"><h1>{pg.title[lang] || pg.title.en}</h1>{pg.blocks.map(b => b.type === 'heading' ? <h2 key={b.id}>{tx(b)}</h2> : b.type === 'text' ? <p key={b.id}>{tx(b)}</p> : b.type === 'image' && b.src ? <img key={b.id} src={asset(b.src)} alt={tx(b)} /> : b.type === 'button' ? <a key={b.id} className="btn" href={/^\//.test(b.href) ? h(b.href) : b.href}>{tx(b)}</a> : b.type === 'question' ? <Questions key={b.id} list={[b]} ctx={ctx} /> : b.type === 'divider' ? <hr key={b.id} /> : b.type === 'ride' ? <RideBox key={b.id} ctx={ctx} u={U()} /> : b.type === 'prices' ? <Prices key={b.id} ctx={ctx} /> : null)}<p className="doc-wa"><a className="btn ghost" href={waHref(ctx.wa)} target="_blank" rel="noopener"><Wa /> {ctx.t.wa}</a></p></article>;
}
// Real prices, straight from the bouquets.
function Prices({ ctx }) {
  const { t, lang, cats, products } = ctx;
  return <table className="prices"><thead><tr><th>{t.occasion}</th><th>{t.count}</th><th>{t.fromTo}</th></tr></thead><tbody>{cats.map(c => { const l = products.filter(p => p.category === c.id).map(p => p.price); return l.length > 0 && <tr key={c.id}><td><a href={h(`/${c.id}`)}>{c[lang]}</a></td><td>{nf(l.length)}</td><td>{t.rideAbout(money(Math.min(...l)), money(Math.max(...l))).replace(/^About | تقريباً$/, '')}</td></tr>; })}</tbody></table>;
}
const ICON = {
  facebook: 'M14 8.5V6.8c0-.8.5-1 .9-1H17V2.500h-2.900C10.900 2.500 10 4.800 10 6.500v2H7.500V12H10v9.500h4V12h2.800l.4-3.500H14Z', instagram: 'M7.500 2.500h9a5 5 0 0 1 5 5v9a5 5 0 0 1-5 5h-9a5 5 0 0 1-5-5v-9a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3v-9a3 3 0 0 0-3-3h-9ZM12 7.200a4.800 4.800 0 1 1 0 9.600 4.800 4.800 0 0 1 0-9.600Zm0 2a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600Zm5.100-3.500a1.200 1.200 0 1 1 0 2.400 1.200 1.200 0 0 1 0-2.400Z',
  tiktok: 'M16.500 2.500c.3 2.300 1.700 3.900 4 4.100v3.300c-1.500 0-2.900-.4-4-1.200v6.400a6.400 6.400 0 1 1-6.400-6.400c.3 0 .6 0 .9.100v3.500a2.900 2.900 0 1 0 2 2.800V2.500h3.500Z', x: 'M4 3.500h4.800l3.900 5.400 4.700-5.400h2.300l-5.900 6.900 6.500 9.100h-4.800l-4.300-6-5.200 6H3.700l6.400-7.500L4 3.500Z', group: 'M8.500 5a3.200 3.200 0 1 1 0 6.400 3.200 3.200 0 0 1 0-6.400Zm7.500 1.500a2.600 2.600 0 1 1 0 5.200 2.600 2.600 0 0 1 0-5.200ZM2.500 18.500c0-3 2.700-5.400 6-5.400s6 2.400 6 5.400v.5h-12v-.5Zm13.600.5c0-2-.7-3.800-1.900-5.100.6-.2 1.200-.3 1.800-.3 3 0 5.500 2.100 5.500 4.900v.5h-5.400Z' };
const iconOf = x => (/groups/.test(x.url) ? 'group' : /facebook/.test(x.url) ? 'facebook' : /instagram/.test(x.url) ? 'instagram' : /tiktok/.test(x.url) ? 'tiktok' : /twitter|x\.com/.test(x.url) ? 'x' : '');
function Social({ site }) {
  return <div className="soc">{(site?.footer?.social || []).filter(x => x.url).map(x => <a key={x.url} href={x.url} target="_blank" rel="noopener" aria-label={x.name} title={x.name}>{iconOf(x) ? <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><path d={ICON[iconOf(x)]} /></svg> : x.name}</a>)}</div>;
}
function Footer({ ctx, site, cookies }) {
  const { t, lang, cats, pages, settings } = ctx, f = site?.footer; if (!f) return null;
  const L = o => o?.[lang] || o?.en || '';
  return (
    <footer className="foot"><div className="wrap foot-in">
      <div className="foot-a"><Brand ctx={ctx} full /><p>{L(f.about)}</p></div>
      {(f.columns || []).map(c => <nav key={c.id} aria-label={L(c.title)}><h2>{L(c.title)}</h2>{c.auto === 'categories' ? [<a key="all" href={h('/bouquets')}>{t.all}</a>, ...cats.map(x => <a key={x.id} href={h(`/${x.id}`)}>{x[lang]}</a>)] : c.auto === 'pages' ? [<a key="tr" href={h('/track')}>{t.track}</a>, ...pages.filter(p => p.footer && !p.guide && p.visible !== false).map(p => <a key={p.id} href={h(p.path)}>{L(p.title)}</a>)] : c.auto === 'guides' ? pages.filter(p => p.footer && p.guide && p.visible !== false).map(p => <a key={p.id} href={h(p.path)}>{L(p.title)}</a>) : (c.links || []).map(l => <a key={l.href} href={/^\//.test(l.href) ? h(l.href) : l.href}>{L(l)}</a>)}</nav>)}
      <div><h2>{L(f.visit?.title)}</h2>{L(f.visit?.address) && <p className="pre-l">{L(f.visit.address)}</p>}{L(f.visit?.hours) && <p>{L(f.visit.hours)}</p>}{settings.ride?.on && settings.ride.points.map(p => <p key={p.id}><b>{pointName(p, lang)}</b><br />{pointPlace(p, lang)}</p>)}{numbers(f.visit?.phone).map(x => <a key={x} href={telHref(x)}>{t.callUs}: <bdi>{x}</bdi></a>)}{numbers(f.visit?.whatsapp).map(x => <a key={x} href={waHref(x)} target="_blank" rel="noopener">{t.waShort}: <bdi>{x}</bdi></a>)}{f.visit?.email && <a href={`mailto:${f.visit.email}`}>{f.visit.email}</a>}<Social site={site} /></div>
    </div><p className="wrap foot-z">© {nf(new Date().getFullYear()).replace(/[٬,]/g, '')} {lang === 'ar' ? 'رانا جابر' : f.copyright}{L(f.payments) && <span>{L(f.payments)}</span>}{cookies && <button onClick={cookies}>{t.ckName}</button>}</p></footer>
  );
}
