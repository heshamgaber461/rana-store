// The moving parts of the shop: the opening stage, the close look, the occasions, the bouquet in her hands.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Minus } from 'lucide-react';
import { TONES } from '../lib/i18n.js';
import { asset } from '../lib/api.js';
import { slidePics } from './Slider.jsx';
import { heroes, roomOf, roomVars, stagePic, wordOf, WIDE } from './rooms.js';
import { canHold } from './cut.js';

const X = {
  en: {
    h1: 'Handmade bouquets for your day', see: 'See this bouquet', next: 'Next', prev: 'Back', colour: 'Choose by colour',
    close: 'Come closer', looks: [['Thin petals, a pearl in the middle', 'Gold wire holds every petal.'], ['Roses that stay open', 'They are artificial, so they do not dry.'], ['Gold beads that move with you', 'They hang under the flowers.']],
    way: 'From the Fatiha to the wedding', from: 'From',
    hands: 'Which one in your hands?', handsSub: 'Tap a bouquet. The picture is a preview.', own: 'Try it on your photo',
    picks: 'Our favourites', all: 'See all', brides: 'Our brides', dress: 'Show us your dress.', dress2: 'We find your bouquet.', find: 'Find my bouquet',
    zoom: 'Tap the bouquet to look closer', out: 'Tap to go back', views: { b: 'The bouquet', r: 'Real photo', h: 'In her hands' }, preview: 'Preview',
  },
  ar: {
    h1: 'بوكيهات هاند ميد ليومك', see: 'شوفي البوكيه', next: 'اللي بعده', prev: 'اللي قبله', colour: 'اختاري على اللون',
    close: 'قرّبي أكتر', looks: [['بتلات شفافة وفي قلبها لولي', 'كل بتلة متثبتة بسلك دهبي.'], ['ورد مفتّح على طول', 'صناعي، فمابيدبلش.'], ['لولي دهبي بيتحرك معاكي', 'نازل من تحت الورد.']],
    way: 'من قراية الفاتحة لحد الفرح', from: 'من',
    hands: 'أنهي واحد في إيدك؟', handsSub: 'دوسي على بوكيه. الصورة للتخيّل بس.', own: 'جربيه على صورتك',
    picks: 'أكتر حاجة بنحبها', all: 'شوفي الكل', brides: 'عرايسنا', dress: 'ورينا فستانك.', dress2: 'نلاقيلك بوكيهك.', find: 'لاقيلي بوكيه',
    zoom: 'دوسي على البوكيه وقرّبي', out: 'دوسي عشان ترجعي', views: { b: 'البوكيه', r: 'صورة حقيقية', h: 'في إيد العروسة' }, preview: 'للتخيّل',
  },
};
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const Fwd = ({ ar, size = 20 }) => (ar ? <ArrowLeft size={size} strokeWidth={1.7} /> : <ArrowRight size={size} strokeWidth={1.7} />);
const Bouquet = ({ p, u, ...more }) => <img src={stagePic(p)} className={canHold(p) ? 'bq' : 'bq flat'} alt={`${u.nameOf(p)}، ${u.lineOf(p)}`} draggable="false" {...more} />;

/* ------------------------------------------------------------------ opening */
export function Opening({ ctx, u, setRoom }) {
  const { lang, products } = ctx, x = X[lang], ar = lang === 'ar', list = heroes(products), n = list.length;
  const [at, setAt] = useState(0), [dir, setDir] = useState(1), [old, setOld] = useState(-1), touched = useRef(false), from = useRef(null);
  const show = (i, d = 1) => { const k = (i + n) % n; if (k === at) return; setDir(d); setOld(at); setAt(k); setRoom(roomOf(list[k].p)); };
  const pick = (i, d) => { touched.current = true; show(i, d); };
  // It changes by itself until someone touches it, and only to a picture that has arrived.
  useEffect(() => {
    if (n < 2) return undefined;
    const im = new Image(); im.src = stagePic(list[(at + 1) % n].p);
    if (calm()) return undefined;
    let id; const step = () => { if (touched.current) return; if (document.hidden || window.scrollY > window.innerHeight * .6 || !im.complete || !im.naturalWidth) id = setTimeout(step, 800); else show(at + 1); };
    id = setTimeout(step, 5200); return () => clearTimeout(id);
  }, [at, n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (old < 0) return undefined; const id = setTimeout(() => setOld(-1), 750); return () => clearTimeout(id); }, [old, at]);
  if (!n) return null;
  const { p, tone } = list[at], nx = list[(at + 1) % n].p, room = roomOf(p), was = old >= 0 && list[old].p;
  const drop = e => { const s = from.current; from.current = null; if (!s) return; const dx = e.clientX - s; if (Math.abs(dx) > 44) { const f = (dx < 0) !== ar; pick(at + (f ? 1 : -1), f ? 1 : -1); } };
  return (
    <section className="stage open" style={{ ...roomVars(room), '--d': ar ? -dir : dir }} aria-roledescription="carousel" onPointerDown={e => { from.current = e.clientX; }} onPointerUp={drop} onPointerCancel={() => { from.current = null; }}>
      <h1 className="open-h">{x.h1}</h1>
      <p className="word" key={`w${at}`} aria-hidden="true" data-n={wordOf(p, 'en', tone).length}>{wordOf(p, lang, tone)}</p>
      {was && <div className="bq-box out" key={`o${old}`} aria-hidden="true"><Bouquet p={was} u={u} alt="" /></div>}
      <a className={`bq-box ${at || old >= 0 ? 'in' : ''}`} key={`b${at}`} href={u.h(`/products/${p.slug}`)} tabIndex={-1} draggable="false"><Bouquet p={p} u={u} fetchPriority={at ? undefined : 'high'} /></a>
      <div className="open-f wrap">
        <div className="open-n" key={`n${at}`}><h2>{u.nameOf(p)}</h2><p>{u.money(p.price)}</p><a className="btn on" href={u.h(`/products/${p.slug}`)}>{x.see}</a></div>
        <div className="open-c" role="group" aria-label={x.colour}>{list.map((q, i) => { const t = TONES.find(z => z.id === q.tone); return <button key={q.p.sku} aria-pressed={i === at} aria-label={t?.[lang]} title={t?.[lang]} onClick={() => pick(i, i > at ? 1 : -1)}><i style={{ background: t?.hex }} /></button>; })}</div>
        <button className="open-x" onClick={() => pick(at + 1, 1)}><img src={stagePic(nx)} alt="" /><span>{x.next}<Fwd ar={ar} /></span></button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ the close look */
const LOOKS = [[.5, .46, 1], [.56, .33, 2.7], [.32, .5, 2.6], [.53, .86, 2.5]];
export function Closer({ ctx, u }) {
  const { lang, products } = ctx, x = X[lang], p = products.find(q => q.sku === 'K-08'), box = useRef(null), pic = useRef(null), [step, setStep] = useState(0);
  useEffect(() => {
    if (!p || calm()) return undefined;
    let id = 0; const draw = () => {
      id = 0; const b = box.current; if (!b || !pic.current) return; const r = b.getBoundingClientRect(), t = Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight))) * 3.3;
      const k = Math.min(2, Math.floor(t)), f = Math.min(1, Math.max(0, (t - k - .2) / .6)), s = f * f * (3 - 2 * f), A = LOOKS[k], B = LOOKS[k + 1], mix = i => A[i] + (B[i] - A[i]) * s;
      const z = mix(2); pic.current.style.transform = `scale(${z}) translate(${(.5 - mix(0)) * 100}%, ${(.5 - mix(1)) * 100}%)`;
      setStep(t < .5 ? 0 : t < 1.5 ? 1 : t < 2.5 ? 2 : 3);
    };
    const ask = () => { if (!id) id = requestAnimationFrame(draw); };
    draw(); window.addEventListener('scroll', ask, { passive: true }); window.addEventListener('resize', ask);
    return () => { window.removeEventListener('scroll', ask); window.removeEventListener('resize', ask); cancelAnimationFrame(id); };
  }, [p]);
  if (!p) return null;
  return (
    <section className="closer" ref={box} style={roomVars(roomOf(p))}><div className="closer-in">
      <div className="closer-p"><img ref={pic} src="/images/stage/k-08-close.webp" alt={`${u.nameOf(p)}، ${u.lineOf(p)}`} width="1298" height="1838" loading="lazy" /></div>
      <div className={`closer-h ${step === 0 ? 'on' : ''}`}><h2>{x.close}</h2></div>
      <ol>{x.looks.map(([a, b], i) => <li key={i} className={step === i + 1 ? 'on' : ''}><h3>{a}</h3><p>{b}</p>{i === 2 && <a className="btn on" href={u.h(`/products/${p.slug}`)}>{u.nameOf(p)}</a>}</li>)}</ol>
    </div></section>
  );
}

/* ------------------------------------------------------------------ the occasions, in the order they come */
const ORDER = ['fatiha', 'engagement', 'katb-ketab', 'wedding'], FACE = { fatiha: 'F-11', engagement: 'E-10', 'katb-ketab': 'K-06', wedding: 'W-03' }, WAY = { fatiha: 'rose', engagement: 'plum', 'katb-ketab': 'clay', wedding: 'sea' };
const BG = { rose: ['#e8a3ad', '#2a0d15'], plum: ['#47284f', '#fff'], clay: ['#b4543a', '#fff'], sea: ['#1f6672', '#fff'] };
export function Way({ ctx, u }) {
  const { lang, products, cats } = ctx, x = X[lang], [on, setOn] = useState('wedding');
  const list = [...cats].sort((a, b) => (ORDER.indexOf(a.id) + 9) % 9 - (ORDER.indexOf(b.id) + 9) % 9).map((c, i) => {
    const l = products.filter(p => p.category === c.id || p.also?.includes(c.id)); if (!l.length) return null;
    const his = products.find(q => q.colors[0].images[0] === c.image && canHold(q)), plain = !c.image || his, asIs = !his || ['W-01', 'E-10', 'F-04', 'K-08'].includes(his.sku), p = (plain && asIs && l.find(q => q.sku === FACE[c.id])) || his || l.find(canHold) || l[0], [bg, fg] = BG[WAY[c.id]] || Object.values(BG)[i % 4];
    return { c, p, bg, fg, photo: plain ? '' : c.image, low: Math.min(...l.map(q => q.price)) };
  }).filter(Boolean);
  return (
    <section className="way"><h2 className="wrap">{x.way}</h2><div className="way-in">{list.map(({ c, p, bg, fg, photo, low }) => (
      <a key={c.id} href={u.h(`/${c.id}`)} className={on === c.id ? 'on' : ''} style={{ background: bg, color: fg }} onMouseEnter={() => setOn(c.id)} onFocus={() => setOn(c.id)}>
        <span className="way-p"><img src={photo ? asset(photo) : stagePic(p)} className={photo ? 'photo' : canHold(p) ? '' : 'photo'} alt="" loading="lazy" /></span>
        <span className="way-t"><b>{c[lang]}</b><small>{x.from} {u.money(low)}</small></span><span className="way-g"><Fwd ar={lang === 'ar'} size={26} /></span>
      </a>))}</div></section>
  );
}

/* ------------------------------------------------------------------ in her hands */
export function HandsPic({ p, u, label }) {
  return <div className="hands-p"><img src="/images/brand/bride-tulips.webp" alt="" width="640" height="800" loading="lazy" />{p && <img key={p.sku} className="hands-b" src={stagePic(p)} alt={`${u.nameOf(p)}، ${u.lineOf(p)}`} />}<small>{label}</small></div>;
}
export const canWear = p => WIDE.includes(p?.sku);
export function Hands({ ctx, u }) {
  const { lang, products } = ctx, x = X[lang], list = WIDE.map(s => products.find(p => p.sku === s)).filter(Boolean).slice(0, 6), [at, setAt] = useState(0), p = list[at];
  if (!p) return null;
  return (
    <section className="hands wrap"><HandsPic p={p} u={u} label={x.preview} />
      <div className="hands-s"><h2>{x.hands}</h2><p>{x.handsSub}</p>
        <ul>{list.map((q, i) => <li key={q.sku}><button aria-pressed={i === at} aria-label={u.nameOf(q)} style={{ background: roomOf(q).tint }} onClick={() => setAt(i)}><img src={stagePic(q)} alt="" loading="lazy" /></button></li>)}</ul>
        <div className="hands-n" aria-live="polite"><a href={u.h(`/products/${p.slug}`)}>{u.nameOf(p)}</a><span>{u.money(p.price)}</span></div>
        <div className="row-s"><a className="btn" href={u.h(`/products/${p.slug}`)}>{x.see}</a><a className="btn ghost" href={u.h(`/mirror?b=${p.sku}`)}>{x.own}</a></div>
      </div></section>
  );
}

/* ------------------------------------------------------------------ favourites and brides */
export function Picks({ ctx, u, picks }) {
  const { lang } = ctx, x = X[lang], list = picks.slice(0, 7);
  return (
    <section className="wrap sec picks"><div className="sec-h"><h2>{x.picks}</h2><a className="more" href={u.h('/bouquets')}>{x.all} <Fwd ar={lang === 'ar'} size={17} /></a></div>
      <div className={`bento n${list.length}`}>{list.map(p => <a key={p.sku} href={u.h(`/products/${p.slug}`)} style={roomVars(roomOf(p))}><Bouquet p={p} u={u} loading="lazy" /><span><b>{u.nameOf(p)}</b><small>{u.money(p.price)}</small></span></a>)}</div></section>
  );
}
export function Film({ ctx, u, alt, slides = [], brides = true }) {
  const { lang } = ctx, x = X[lang], own = brides ? ['sea', 'night'].map(k => ({ id: k, src: `/images/brand/bride-${k}.webp` })) : [];
  const from = slides.map(s => ({ id: s.id, src: slidePics(s).tall, href: s.href, say: lang === 'ar' ? s.titleAr || s.title : s.title }));
  const list = []; for (let i = 0; i < Math.max(own.length, from.length); i += 1) { if (from[i]) list.push(from[i]); if (own[i]) list.push(own[i]); }
  if (!list.length) return null;
  return (
    <section className="film"><h2 className="wrap">{x.brides}</h2><ul tabIndex={0} aria-label={x.brides}>{list.map(s => <li key={s.id || s.src}>{s.href ? <a href={u.h(s.href)}><img src={s.src} alt={s.say || alt} loading="lazy" width="800" height="1000" /><b>{s.say}</b></a> : <img src={s.src} alt={alt} loading="lazy" width="640" height="800" />}</li>)}</ul></section>
  );
}
export function Dress({ ctx, u }) {
  const x = X[ctx.lang];
  return <section className="dress"><a className="wrap" href={u.h('/mirror')}><h2>{x.dress}<br />{x.dress2}</h2><span className="btn on">{x.find}</span></a></section>;
}

/* ------------------------------------------------------------------ one bouquet: tap it anywhere to look closer */
export function Art({ p, ctx, u, imgs, pic }) {
  const { lang } = ctx, x = X[lang], room = roomOf(p), held = canHold(p), views = ['b', ...(imgs.length > 1 ? ['r'] : []), ...(canWear(p) ? ['h'] : [])];
  const [v, setV] = useState('b'), [z, setZ] = useState(null), box = useRef(null), from = useRef(null);
  const tap = e => { if (z) { setZ(null); return; } const r = box.current.getBoundingClientRect(); setZ({ x: e.clientX ? (e.clientX - r.left) / r.width * 100 : 50, y: e.clientY ? (e.clientY - r.top) / r.height * 100 : 38 }); };
  const look = e => { if (!z || e.pointerType !== 'mouse') return; const r = box.current.getBoundingClientRect(); setZ({ x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100 }); };
  const slide = e => { if (!z || e.pointerType === 'mouse' || !from.current) return; const r = box.current.getBoundingClientRect(), [a, b] = from.current; from.current = [e.clientX, e.clientY, true]; setZ(s => s && ({ x: Math.min(100, Math.max(0, s.x - (e.clientX - a) / r.width * 70)), y: Math.min(100, Math.max(0, s.y - (e.clientY - b) / r.height * 70)) })); };
  return (
    <div className={`art stage v-${v} ${z ? 'zoomed' : ''}`} style={roomVars(room)}>
      {v === 'b' && <p className="word" aria-hidden="true" data-n={wordOf(p, 'en').length}>{wordOf(p, lang)}</p>}
      {v === 'b' && <button className="art-b" ref={box} aria-label={z ? x.out : x.zoom} onPointerDown={e => { from.current = [e.clientX, e.clientY, false]; }} onPointerMove={e => { look(e); slide(e); }} onPointerUp={() => { const f = from.current; from.current = null; if (f) from.current = f[2] ? ['moved'] : null; }} onClick={e => { const m = from.current?.[0] === 'moved'; from.current = null; if (!m) tap(e); }}><img src={stagePic(p)} className={held ? 'bq' : 'bq flat'} style={z ? { transform: 'scale(2.3)', transformOrigin: `${z.x}% ${z.y}%` } : undefined} alt={`${u.nameOf(p)}، ${u.lineOf(p)}`} fetchPriority="high" draggable="false" /><i>{z ? <Minus size={20} /> : <Plus size={20} />}</i></button>}
      {v === 'r' && <div className="art-r">{imgs.slice(1).map(s => <img key={s} {...pic(s, '(max-width: 900px) 100vw, 55vw', 600)} alt={`${u.nameOf(p)}، ${x.views.r}`} />)}</div>}
      {v === 'h' && <HandsPic p={p} u={u} label={x.preview} />}
      {views.length > 1 && <div className="art-v" role="group">{views.map(k => <button key={k} aria-pressed={v === k} onClick={() => { setV(k); setZ(null); }}>{x.views[k]}</button>)}</div>}
    </div>
  );
}
