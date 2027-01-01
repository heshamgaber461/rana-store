// The moving parts of the shop: the opening, the occasions, the close look, the real photos.
// One quiet ground for the whole shop. The photos are used whole, never cut out: they melt into the ground.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Minus } from 'lucide-react';
import { asset, pic } from '../lib/api.js';
import { slidePics } from './Slider.jsx';

const X = {
  en: {
    h1: 'Handmade bouquets for your day', see: 'See this bouquet', next: 'Next', prev: 'Back', choose: 'Choose a bouquet',
    close: 'Come closer', looks: [['Thin petals, a pearl in the middle', 'Gold wire holds every petal.'], ['Roses that stay open', 'They are artificial, so they do not dry.'], ['Gold beads under the flowers', 'They move when you move.']],
    way: 'From the Fatiha to the wedding', from: 'From', hands: 'Real photos, by Rana', picks: 'Our favourites', all: 'See all', brides: 'Our brides', dress: 'Show us your dress.', dress2: 'We find your bouquet.', find: 'Find my bouquet',
    zoom: 'Tap the bouquet to look closer', out: 'Tap to go back', views: { b: 'The bouquet', r: 'Real photo' },
  },
  ar: {
    h1: 'بوكيهات هاند ميد ليومك', see: 'شوفي البوكيه', next: 'اللي بعده', prev: 'اللي قبله', choose: 'اختاري بوكيه',
    close: 'قرّبي أكتر', looks: [['بتلات شفافة وفي قلبها لولي', 'كل بتلة متثبتة بسلك دهبي.'], ['ورد مفتّح على طول', 'صناعي، فمابيدبلش.'], ['لولي دهبي تحت الورد', 'بيتحرك مع حركتك.']],
    way: 'من قراية الفاتحة لحد الفرح', from: 'من', hands: 'صور حقيقية من رانا', picks: 'أكتر حاجة بنحبها', all: 'شوفي الكل', brides: 'عرايسنا', dress: 'ورينا فستانك.', dress2: 'نلاقيلك بوكيهك.', find: 'لاقيلي بوكيه',
    zoom: 'دوسي على البوكيه وقرّبي', out: 'دوسي عشان ترجعي', views: { b: 'البوكيه', r: 'صورة حقيقية' },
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
const ORDER = ['fatiha', 'engagement', 'katb-ketab', 'wedding'];
export function Way({ ctx, u }) {
  const { lang, products, cats, settings } = ctx, x = X[lang], [on, setOn] = useState('wedding');
  const list = [...cats].sort((a, b) => (ORDER.indexOf(a.id) + 9) % 9 - (ORDER.indexOf(b.id) + 9) % 9).map(c => {
    const l = products.filter(p => p.category === c.id || p.also?.includes(c.id)); if (!l.length) return null;
    const s = (settings.banner || []).find(b => b.href === `/${c.id}` && b.image), first = l.find(real) || l[0];
    return { c, src: s ? slidePics(s).tall : c.id === 'katb-ketab' ? '/images/brand/bride-tulips.webp' : asset(real(first) || face(first)), low: Math.min(...l.map(q => q.price)) };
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

/* ------------------------------------------------------------------ brides, and the dress */
export function Film({ ctx, u, alt, slides = [], brides = true }) {
  const { lang, cats } = ctx, x = X[lang], own = brides ? ['sea', 'night'].map(k => ({ id: k, src: `/images/brand/bride-${k}.webp` })) : [];
  // Pictures the shop adds for something other than an occasion show here.
  const list = [...own, ...slides.filter(s => s.image && !cats.some(c => s.href === `/${c.id}`)).map(s => ({ id: s.id, src: slidePics(s).tall, href: s.href, say: lang === 'ar' ? s.titleAr || s.title : s.title }))];
  if (!list.length) return null;
  return <section className="film wrap"><h2>{x.brides}</h2><ul>{list.map(s => <li key={s.id || s.src}>{s.href ? <a href={u.h(s.href)}><img src={s.src} alt={s.say || alt} loading="lazy" /><b>{s.say}</b></a> : <img src={s.src} alt={alt} loading="lazy" width="640" height="800" />}</li>)}</ul></section>;
}
export function Dress({ ctx, u }) {
  const x = X[ctx.lang];
  return <section className="dress"><a className="wrap" href={u.h('/mirror')}><h2>{x.dress}<br />{x.dress2}</h2><span className="btn light">{x.find}</span></a></section>;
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
