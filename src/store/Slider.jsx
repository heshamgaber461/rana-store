// The wide opening pictures. Swipe, arrows or dots; moves by itself until someone touches it.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { asset } from '../lib/api.js';

const own = src => /^\/images\/brand\/slide-[a-z]+\.webp$/.test(src || '');
export const slidePics = s => (own(s.image) ? { tall: s.image.replace('.webp', '.m.webp'), set: `${s.image.replace('.webp', '.w1080.webp')} 1080w, ${s.image} 1800w`, src: s.image } : { tall: asset(s.tall || s.image), set: undefined, src: asset(s.image) });

export default function Slider({ slides, seconds = 6, lang, h, next, prev }) {
  const box = useRef(null), [at, setAt] = useState(0), still = useRef(false), n = slides.length;
  const go = i => { const el = box.current, k = (i + n) % n; if (el) el.scrollTo({ left: (lang === 'ar' ? -1 : 1) * k * el.clientWidth, behavior: 'smooth' }); setAt(k); };
  useEffect(() => {
    if (n < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const id = setInterval(() => { if (!still.current && !document.hidden) go(at + 1); }, seconds * 1000);
    return () => clearInterval(id);
  }, [at, n, seconds, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const L = (o, k) => (lang === 'ar' ? o[`${k}Ar`] || o[k] : o[k]);
  const Prev = lang === 'ar' ? ArrowRight : ArrowLeft, Next = lang === 'ar' ? ArrowLeft : ArrowRight;
  return (
    <section className="sl" aria-roledescription="carousel" onPointerDown={() => { still.current = true; }} onFocus={() => { still.current = true; }}>
      <ul ref={box} onScroll={e => { const k = Math.round(Math.abs(e.currentTarget.scrollLeft) / e.currentTarget.clientWidth); if (k !== at) setAt(k); }}>
        {slides.map((s, i) => { const p = slidePics(s), H = i ? 'h2' : 'h1'; return (
          <li key={s.id || i} aria-hidden={i !== at}>
            <picture><source media="(max-width: 700px)" srcSet={p.tall} /><img src={p.src} srcSet={p.set} sizes="100vw" alt="" width="1800" height="800" loading={i ? 'lazy' : 'eager'} fetchPriority={i ? 'low' : 'high'} decoding={i ? 'async' : 'sync'} /></picture>
            <div><H>{L(s, 'title')}</H>{s.href && <a className="btn light" href={h(s.href)} tabIndex={i === at ? 0 : -1}>{L(s, 'cta')}</a>}</div>
          </li>); })}
      </ul>
      {n > 1 && <><button className="sl-a p" aria-label={prev} onClick={() => go(at - 1)}><Prev size={22} strokeWidth={1.5} /></button><button className="sl-a n" aria-label={next} onClick={() => go(at + 1)}><Next size={22} strokeWidth={1.5} /></button>
        <div className="sl-d">{slides.map((s, i) => <button key={s.id || i} aria-label={`${i + 1}`} aria-current={i === at} onClick={() => go(i)} />)}</div></>}
    </section>
  );
}
