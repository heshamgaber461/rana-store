// The moving parts of the shop: the opening, the occasions, the close look, the real photos.
// One quiet ground for the whole shop. The photos are used whole, never cut out: they melt into the ground.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Minus, X as Close } from 'lucide-react';
import { asset, pic } from '../lib/api.js';
import { slidePics, altOf } from './Slider.jsx';
import BRIDES from './brides.json';

const X = {
  en: {
    h1: 'Handmade bouquets for your day', see: 'See this bouquet', next: 'Next', prev: 'Back', choose: 'Choose a bouquet',
    close: 'Come closer', looks: [['Thin petals, a pearl in the middle', 'Gold wire holds every petal.'], ['Roses that stay open', 'They are artificial, so they do not dry.'], ['Gold beads under the flowers', 'They move when you move.']],
    way: 'From the Fatiha to the wedding', from: 'From', hands: 'Real photos, by Rana', picks: 'Our favourites', all: 'See all', brides: 'Our brides', dress: 'Show us your dress.', dress2: 'We find your bouquet.', find: 'Find my bouquet',
    zoom: 'Tap the bouquet to look closer', out: 'Tap to go back', views: { b: 'The bouquet', r: 'Real photo' }, allBrides: n => `All ${n} photos`, bridesText: 'Real brides and couples with bouquets by Rana.', onDay: 'On their day', wide: 'Pictures', shut: 'Close',
  },
  ar: {
    h1: 'بوكيهات هاند ميد ليومك', see: 'شوفي البوكيه', next: 'اللي بعده', prev: 'اللي قبله', choose: 'اختاري بوكيه',
    close: 'قرّبي أكتر', looks: [['بتلات شفافة وفي قلبها لولي', 'كل بتلة متثبتة بسلك دهبي.'], ['ورد مفتّح على طول', 'صناعي، فمابيدبلش.'], ['لولي دهبي تحت الورد', 'بيتحرك مع حركتك.']],
    way: 'من قراية الفاتحة لحد الفرح', from: 'من', hands: 'صور حقيقية من رانا', picks: 'أكتر حاجة بنحبها', all: 'شوفي الكل', brides: 'عرايسنا', dress: 'ورينا فستانك.', dress2: 'نلاقيلك بوكيهك.', find: 'لاقيلي بوكيه',
    zoom: 'دوسي على البوكيه وقرّبي', out: 'دوسي عشان ترجعي', views: { b: 'البوكيه', r: 'صورة حقيقية' }, allBrides: n => `كل الصور (${n})`, bridesText: 'عرايس حقيقيين مع بوكيهات رانا.', onDay: 'في يومهم', wide: 'صور', shut: 'اقفل',
  },
};
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const Fwd = ({ ar, size = 20 }) => (ar ? <ArrowLeft size={size} strokeWidth={1.6} /> : <ArrowRight size={size} strokeWidth={1.6} />);
const face = p => p.colors[0].images[0], real = p => p.colors[0].images[1];
const find = (l, skus) => skus.map(s => l.find(p => p.sku === s)).filter(Boolean);
export const opening = l => { const a = find(l, ['K-08', 'F-02', 'W-07', 'E-10', 'W-01', 'E-06']); return a.length ? a : l.slice(0, 6); };

/* ------------------------------------------------------------------ opening */
export function Opening({ ctx, u }) {
  const { lang, products } = ctx, x = X[lang], ar = lang === 'ar', list = opening(products), n = list.length;
  const [at, setAt] = useState(0), touched = useRef(false), from = useRef(null);
  const go = (i, mine) => { if (mine) touched.current = true; setAt((i + n) % n); };
  // It changes by itself until someone touches it, and only to a photo that has arrived.
  useEffect(() => {
    if (n < 2) return undefined;
    const im = new Image(); im.src = face(list[(at + 1) % n]);
    if (calm()) return undefined;
    let id; const step = () => { if (touched.current) return; if (document.hidden || window.scrollY > window.innerHeight * .6 || !im.complete || !im.naturalWidth) id = setTimeout(step, 800); else go(at + 1); };
    id = setTimeout(step, 6000); return () => clearTimeout(id);
  }, [at, n]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!n) return null;
  const p = list[at];
  const drop = e => { const s = from.current; from.current = null; if (s === null) return; const dx = e.clientX - s; if (Math.abs(dx) > 44) go(at + ((dx < 0) !== ar ? 1 : -1), true); };
  return (
    <section className="open" aria-roledescription="carousel" onPointerDown={e => { from.current = e.clientX; }} onPointerUp={drop} onPointerCancel={() => { from.current = null; }}>
      <a className="open-p" href={u.h(`/products/${p.slug}`)} tabIndex={-1} draggable="false"><img key={p.sku} className={at ? 'mel go' : 'mel'} {...pic(face(p), '(max-width: 800px) 100vw, 60vw')} alt={`${u.nameOf(p)}، ${u.lineOf(p)}`} width="760" height="950" draggable="false" fetchPriority={at ? undefined : 'high'} /></a>
      <div className="open-t wrap"><h1>{x.h1}</h1><div className="open-n" key={p.sku}><h2>{u.nameOf(p)}</h2><p>{u.money(p.price)}</p></div><a className="btn" href={u.h(`/products/${p.slug}`)}>{x.see}</a></div>
      <div className="open-c" role="group" aria-label={x.choose}>{list.map((q, i) => <button key={q.sku} aria-pressed={i === at} aria-label={u.nameOf(q)} onClick={() => go(i, true)}><img className="mel" {...pic(face(q), '64px')} alt="" width="64" height="80" /></button>)}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ the occasions, in the order they come, in real photos */
const ORDER = ['fatiha', 'engagement', 'katb-ketab', 'wedding'], FACE = { fatiha: 'b10', engagement: 'b06', 'katb-ketab': 'b07', wedding: 'b01' };
export function Way({ ctx, u }) {
  const { lang, products, cats } = ctx, x = X[lang], [on, setOn] = useState('wedding');
  const list = [...cats].sort((a, b) => (ORDER.indexOf(a.id) + 9) % 9 - (ORDER.indexOf(b.id) + 9) % 9).map(c => {
    const l = products.filter(p => p.category === c.id || p.also?.includes(c.id)); if (!l.length) return null;
const first = l.find(real) || l[0], b = FACE[c.id] && BRIDES.find(x => x[0] === FACE[c.id]);
    return { c, src: b ? brideSrc(b[0]) : asset(real(first) || face(first)), low: Math.min(...l.map(q => q.price)) };
  }).filter(Boolean);
  return (
    <section className="way"><h2 className="wrap">{x.way}</h2><div className="way-in wrap">{list.map(({ c, src, low }) => (
      <a key={c.id} href={u.h(`/${c.id}`)} className={on === c.id ? 'on' : ''} onMouseEnter={() => setOn(c.id)} onFocus={() => setOn(c.id)}>
        <img src={src} alt="" loading="lazy" /><span><b>{c[lang]}</b><small>{x.from} {u.money(low)}</small></span>
      </a>))}</div></section>
  );
}

/* ------------------------------------------------------------------ the close look */
const LOOKS = [[.5, .5, 1], [.545, .355, 2.5], [.335, .5, 2.4], [.525, .82, 2.4]];
export function Closer({ ctx, u }) {
  const { lang, products } = ctx, x = X[lang], p = products.find(q => q.sku === 'K-08'), box = useRef(null), ph = useRef(null), [step, setStep] = useState(0);
  useEffect(() => {
    if (!p || calm()) return undefined;
    let id = 0; const draw = () => {
      id = 0; const b = box.current; if (!b || !ph.current) return; const r = b.getBoundingClientRect(), t = Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight))) * 3.3;
      const k = Math.min(2, Math.floor(t)), f = Math.min(1, Math.max(0, (t - k - .2) / .6)), s = f * f * (3 - 2 * f), A = LOOKS[k], B = LOOKS[k + 1], mix = i => A[i] + (B[i] - A[i]) * s;
      ph.current.style.transform = `scale(${mix(2)}) translate(${(.5 - mix(0)) * 100}%, ${(.5 - mix(1)) * 100}%)`;
      setStep(t < .5 ? 0 : t < 1.5 ? 1 : t < 2.5 ? 2 : 3);
    };
    const ask = () => { if (!id) id = requestAnimationFrame(draw); };
    draw(); window.addEventListener('scroll', ask, { passive: true }); window.addEventListener('resize', ask);
    return () => { window.removeEventListener('scroll', ask); window.removeEventListener('resize', ask); cancelAnimationFrame(id); };
  }, [p]);
  if (!p) return null;
  return (
    <section className="closer" ref={box}><div className="closer-in">
      <div className="closer-p"><img ref={ph} className="mel" src="/images/brand/close.webp" alt={`${u.nameOf(p)}، ${u.lineOf(p)}`} width="1520" height="1900" loading="lazy" /></div>
      <div className={`closer-h ${step === 0 ? 'on' : ''}`}><h2>{x.close}</h2></div>
      <ol>{x.looks.map(([a, b], i) => <li key={i} className={step === i + 1 ? 'on' : ''}><h3>{a}</h3><p>{b}</p>{i === 2 && <a className="btn" href={u.h(`/products/${p.slug}`)}>{x.see}</a>}</li>)}</ol>
    </div></section>
  );
}

/* ------------------------------------------------------------------ favourites */
export function Picks({ ctx, u, picks }) {
  const { lang } = ctx, x = X[lang], list = picks.slice(0, 7);
  return (
    <section className="wrap sec picks"><div className="sec-h"><h2>{x.picks}</h2><a className="more" href={u.h('/bouquets')}>{x.all} <Fwd ar={lang === 'ar'} size={17} /></a></div>
      <div className={`bento n${list.length}`}>{list.map((p, i) => <a key={p.sku} href={u.h(`/products/${p.slug}`)}><img className="mel" {...pic(face(p), i ? '(max-width: 800px) 50vw, 25vw' : '(max-width: 800px) 100vw, 50vw')} alt={u.lineOf(p)} loading="lazy" /><span><b>{u.nameOf(p)}</b><small>{u.money(p.price)}</small></span></a>)}</div></section>
  );
}

/* ------------------------------------------------------------------ real photos: touch a name, see it in the hand */
export function Hands({ ctx, u }) {
  const { lang, products } = ctx, x = X[lang], list = find(products, ['K-09', 'E-05', 'W-07', 'F-08', 'K-08', 'E-12']).filter(real), [at, setAt] = useState(0), p = list[at];
  if (!p) return null;
  return (
    <section className="hands wrap"><a className="hands-p" href={u.h(`/products/${p.slug}`)} tabIndex={-1}>{list.map((q, i) => <img key={q.sku} className={i === at ? 'on' : ''} aria-hidden={i !== at} {...pic(real(q), '(max-width: 800px) 100vw, 50vw', 600)} alt={`${u.nameOf(q)}، ${u.lineOf(q)}`} loading="lazy" />)}</a>
      <div className="hands-s"><h2>{x.hands}</h2>
        <ul>{list.map((q, i) => <li key={q.sku}><button aria-pressed={i === at} onMouseEnter={() => setAt(i)} onClick={() => setAt(i)}><b>{u.nameOf(q)}</b><span>{u.money(q.price)}</span></button></li>)}</ul>
        <a className="btn" href={u.h(`/products/${p.slug}`)}>{x.see}</a>
      </div></section>
  );
}

/* ------------------------------------------------------------------ the wide pictures */
export function Wide({ ctx, u }) {
  const { lang, settings } = ctx, x = X[lang], ar = lang === 'ar', list = (settings.banner || []).filter(s => s.image), n = list.length, secs = Math.max(4, settings.bannerSeconds || 6);
  const [at, setAt] = useState(0), [seen, setSeen] = useState(1), still = useRef(false), box = useRef(null), from = useRef(null);
  const go = (i, mine) => { if (mine) still.current = true; const k = (i + n) % n; setSeen(s => Math.max(s, Math.min(n, k + 2))); setAt(k); };
  // It starts when it is on the screen, and stops for good once someone touches it.
  useEffect(() => {
    if (n < 2 || calm()) return undefined;
    let id; const step = () => { if (still.current) return; const r = box.current.getBoundingClientRect(), on = r.top < window.innerHeight * .7 && r.bottom > 80, im = box.current.querySelectorAll('li img')[(at + 1) % n]; if (on) setSeen(s => Math.max(s, Math.min(n, at + 2))); if (document.hidden || !on || (im && (!im.complete || !im.naturalWidth))) id = setTimeout(step, 700); else go(at + 1); };
    id = setTimeout(step, secs * 1000); return () => clearTimeout(id);
  }, [at, n, secs]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!n) return null;
  const L = (o, k) => (ar ? o[`${k}Ar`] || o[k] : o[k]), drop = e => { const s = from.current; from.current = null; if (s === null) return; const dx = e.clientX - s; if (Math.abs(dx) > 44) go(at + ((dx < 0) !== ar ? 1 : -1), true); };
  return (
    <section className="wide" ref={box} aria-roledescription="carousel" aria-label={x.wide} onPointerDown={e => { from.current = e.clientX; }} onPointerUp={drop} onPointerCancel={() => { from.current = null; }}>
      <ul>{list.map((s, i) => { const p = slidePics(s); return i < seen && <li key={s.id || i} className={i === at ? 'on' : ''} aria-hidden={i !== at}><picture><source media="(max-width: 700px)" srcSet={p.tall} /><img src={p.src} srcSet={p.set} sizes="100vw" alt={altOf(s, lang)} loading="lazy" draggable="false" /></picture></li>; })}</ul>
      <div className="wide-t wrap" key={at}><h2>{L(list[at], 'title')}</h2>{list[at].href && <a className="btn light" href={u.h(list[at].href)}>{L(list[at], 'cta')}</a>}</div>
      {n > 1 && <div className="wide-c wrap"><button aria-label={x.prev} onClick={() => go(at - 1, true)}><Fwd ar={!ar} /></button><span aria-hidden="true">{at + 1} / {n}</span><button aria-label={x.next} onClick={() => go(at + 1, true)}><Fwd ar={ar} /></button></div>}
    </section>
  );
}

/* ------------------------------------------------------------------ brides */
const brideSrc = id => `/images/brides/${id}.webp`, bridePic = (b, sizes) => ({ src: brideSrc(b[0]), srcSet: `/images/brides/${b[0]}.w480.webp 480w, ${brideSrc(b[0])} ${b[1]}w`, sizes, width: b[1], height: b[2] });
function Look({ list, at, set, x, ar }) {
  const box = useRef(null), b = list[at], n = list.length, from = useRef(null), go = d => set((at + d + n) % n);
  useEffect(() => {
    const back = document.activeElement; box.current.querySelector('button').focus(); document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; back?.focus?.(); };
  }, []);
  const key = e => { if (e.key === 'Escape') set(-1); if (e.key === 'ArrowRight') go(ar ? -1 : 1); if (e.key === 'ArrowLeft') go(ar ? 1 : -1); if (e.key === 'Tab') { const a = [...box.current.querySelectorAll('button')], k = a.indexOf(document.activeElement); e.preventDefault(); a[(k + (e.shiftKey ? -1 : 1) + a.length) % a.length].focus(); } };
  return (
    <div className="look" ref={box} role="dialog" aria-modal="true" aria-label={x.brides} onKeyDown={key} onClick={e => e.target.tagName !== 'BUTTON' && !e.target.closest('button') && e.target.tagName !== 'IMG' && set(-1)} onPointerDown={e => { from.current = e.clientX; }} onPointerUp={e => { const dx = e.clientX - (from.current ?? e.clientX); from.current = null; if (Math.abs(dx) > 44) go((dx < 0) !== ar ? 1 : -1); }}>
      <button className="look-x" aria-label={x.shut} onClick={() => set(-1)}><Close size={24} strokeWidth={1.6} /></button>
      <button className="look-p" aria-label={x.prev} onClick={() => go(-1)}><Fwd ar={!ar} size={24} /></button>
      <img key={b[0]} {...bridePic(b, '100vw')} alt={ar ? x.brides : b[3]} draggable="false" />
      <button className="look-n" aria-label={x.next} onClick={() => go(1)}><Fwd ar={ar} size={24} /></button>
    </div>
  );
}
const Wall = ({ list, x, ar, eager = 0 }) => {
  const [at, set] = useState(-1);
  return <><ul className="wall">{list.map((b, i) => <li key={b[0]}><button aria-label={ar ? x.brides : b[3]} onClick={() => set(i)}><img {...bridePic(b, '(max-width: 800px) 50vw, 25vw')} alt={ar ? x.brides : b[3]} loading={i < eager ? 'eager' : 'lazy'} /></button></li>)}</ul>{at >= 0 && <Look list={list} at={at} set={set} x={x} ar={ar} />}</>;
};
export function Film({ ctx, u }) {
  const x = X[ctx.lang], ar = ctx.lang === 'ar';
  return <section className="film wrap"><div className="sec-h"><h2>{x.brides}</h2><a className="more" href={u.h('/brides')}>{x.allBrides(BRIDES.length)} <Fwd ar={ar} size={17} /></a></div><Wall list={BRIDES.slice(0, 16)} x={x} ar={ar} /></section>;
}
export function Brides({ ctx }) {
  const x = X[ctx.lang];
  return <div className="wrap brides-pg"><h1>{x.brides}</h1><p>{x.bridesText}</p><Wall list={BRIDES} x={x} ar={ctx.lang === 'ar'} eager={8} /></div>;
}
// A row of photos for one occasion.
export function Strip({ ctx, cat, title }) {
  const x = X[ctx.lang], ar = ctx.lang === 'ar', own = BRIDES.filter(b => b[4] === cat), list = cat ? own : BRIDES.slice(0, 14), [at, set] = useState(-1);
  if (!list.length) return null;
  return <section className="strip" aria-label={x.brides}>{title && <h2 className="wrap">{x.onDay}</h2>}<ul tabIndex={0} aria-label={x.brides}>{list.map((b, i) => <li key={b[0]}><button aria-label={ar ? x.brides : b[3]} onClick={() => set(i)}><img {...bridePic(b, '(max-width: 800px) 60vw, 360px')} alt={ar ? x.brides : b[3]} loading={!title && i < 4 ? 'eager' : 'lazy'} draggable="false" /></button></li>)}</ul>{at >= 0 && <Look list={list} at={at} set={set} x={x} ar={ar} />}</section>;
}
export function Dress({ ctx, u }) {
  const x = X[ctx.lang];
  return <section className="dress"><picture><source media="(max-width: 700px)" srcSet="/images/brand/slide-dance.m.webp" /><img src="/images/brand/slide-dance.webp" alt="" loading="lazy" /></picture><a className="wrap" href={u.h('/mirror')}><h2>{x.dress}<br />{x.dress2}</h2><span className="btn light">{x.find}</span></a></section>;
}

/* ------------------------------------------------------------------ one bouquet: tap it anywhere to look closer */
export function Art({ p, ctx, u, imgs }) {
  const { lang } = ctx, x = X[lang], views = ['b', ...(imgs.length > 1 ? ['r'] : [])];
  const [v, setV] = useState('b'), [z, setZ] = useState(null), box = useRef(null), from = useRef(null);
  const spot = e => { const r = box.current.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100 }; };
  const tap = e => setZ(z ? null : e.clientX ? spot(e) : { x: 50, y: 38 });
  const look = e => { if (z && e.pointerType === 'mouse') setZ(spot(e)); };
  const slide = e => { if (!z || e.pointerType === 'mouse' || !from.current) return; const r = box.current.getBoundingClientRect(), [a, b] = from.current; from.current = [e.clientX, e.clientY, true]; setZ(s => s && ({ x: Math.min(100, Math.max(0, s.x - (e.clientX - a) / r.width * 70)), y: Math.min(100, Math.max(0, s.y - (e.clientY - b) / r.height * 70)) })); };
  return (
    <div className={`art v-${v} ${z ? 'zoomed' : ''}`}>
      {v === 'b' && <button className="art-b" ref={box} aria-label={z ? x.out : x.zoom} onPointerDown={e => { from.current = [e.clientX, e.clientY, false]; }} onPointerMove={e => { look(e); slide(e); }} onPointerUp={() => { const f = from.current; from.current = f?.[2] ? ['moved'] : null; }} onClick={e => { const m = from.current?.[0] === 'moved'; from.current = null; if (!m) tap(e); }}><img className="mel" {...pic(imgs[0], '(max-width: 800px) 100vw, 57vw')} style={z ? { transform: 'scale(2.2)', transformOrigin: `${z.x}% ${z.y}%` } : undefined} alt={`${u.nameOf(p)}، ${u.lineOf(p)}`} fetchPriority="high" draggable="false" /><i>{z ? <Minus size={20} /> : <Plus size={20} />}</i></button>}
      {v === 'r' && <div className="art-r">{imgs.slice(1).map(s => <img key={s} {...pic(s, '(max-width: 800px) 100vw, 57vw', 600)} alt={`${u.nameOf(p)}، ${x.views.r}`} />)}</div>}
      {views.length > 1 && <div className="art-v" role="group">{views.map(k => <button key={k} aria-pressed={v === k} onClick={() => { setV(k); setZ(null); }}>{x.views[k]}</button>)}</div>}
    </div>
  );
}
