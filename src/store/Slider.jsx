// The wide opening pictures. Swipe, arrows or dots; moves by itself until someone touches it.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { asset } from '../lib/api.js';

const own = src => /^\/images\/brand\/slide-[a-z]+\.webp$/.test(src || '');
export const slidePics = s => (own(s.image) ? { tall: s.image.replace('.webp', '.m.webp'), set: `${s.image.replace('.webp', '.w1080.webp')} 1080w, ${s.image} 1800w`, src: s.image } : { tall: asset(s.tall || s.image), set: undefined, src: asset(s.image) });

const ALT = {
  wedding: ['Bride and groom with a white bridal bouquet', 'عروسة وعريس ومعاهم بوكيه فرح أبيض'],
  engagement: ['Engaged couple with a bouquet of roses', 'عروسة وعريس في خطوبتهم ومعاهم بوكيه ورد'],
  fatiha: ['White rose bouquet in a white wrap for the Fatiha', 'بوكيه ورد أبيض بلفة بيضا لقراية الفاتحة'],
};
const altOf = (s, lang) => (own(s.image) ? ALT[/slide-([a-z]+)/.exec(s.image)[1]]?.[lang === 'ar' ? 1 : 0] : '') || (lang === 'ar' ? s.titleAr || s.title : s.title) || '';
export default function Slider({ slides, seconds = 6, lang, h, next, prev }) {
  const box = useRef(null), [at, setAt] = useState(0), still = useRef(false), n = slides.length;
  const go = i => { const el = box.current, k = (i + n) % n; if (el) el.scrollTo({ left: (lang === 'ar' ? -1 : 1) * k * el.clientWidth, behavior: 'smooth' }); setAt(k); };
  useEffect(() => {
    if (n < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    // Moves only to a picture that has already arrived.
    let id; const step = () => { if (still.current) return; const pic = box.current?.children[(at + 1) % n]?.querySelector('img'); if (document.hidden || !pic?.complete || !pic.naturalWidth) id = setTimeout(step, 700); else go(at + 1); };
    id = setTimeout(step, seconds * 1000);
    return () => clearTimeout(id);
  }, [at, n, seconds, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  // The other pictures load once the page itself has finished.
  useEffect(() => {
    const load = () => box.current?.querySelectorAll('img[loading=lazy]').forEach(x => { x.loading = 'eager'; });
    if (document.readyState === 'complete') { const id = setTimeout(load, 300); return () => clearTimeout(id); }
    window.addEventListener('load', load, { once: true }); return () => window.removeEventListener('load', load);
  }, []);
  const L = (o, k) => (lang === 'ar' ? o[`${k}Ar`] || o[k] : o[k]);
  const Prev = lang === 'ar' ? ArrowRight : ArrowLeft, Next = lang === 'ar' ? ArrowLeft : ArrowRight;
  return (
    <section className="sl" aria-roledescription="carousel" onPointerDown={() => { still.current = true; }} onFocus={() => { still.current = true; }}>
      <ul ref={box} onScroll={e => { const k = Math.round(Math.abs(e.currentTarget.scrollLeft) / e.currentTarget.clientWidth); if (k !== at) setAt(k); }}>
        {slides.map((s, i) => { const p = slidePics(s), H = i ? 'h2' : 'h1'; return (
          <li key={s.id || i} aria-hidden={i !== at}>
            <picture><source media="(max-width: 700px)" srcSet={p.tall} /><img src={p.src} srcSet={p.set} sizes="100vw" alt={altOf(s, lang)} width="1800" height="800" loading={i ? 'lazy' : 'eager'} fetchPriority={i ? 'low' : 'high'} decoding={i ? 'async' : 'sync'} /></picture>
            <div><H>{L(s, 'title')}</H>{s.href && <a className="btn light" href={h(s.href)} tabIndex={i === at ? 0 : -1}>{L(s, 'cta')}</a>}</div>
          </li>); })}
      </ul>
      {n > 1 && <><button className="sl-a p" aria-label={prev} onClick={() => go(at - 1)}><Prev size={22} strokeWidth={1.5} /></button><button className="sl-a n" aria-label={next} onClick={() => go(at + 1)}><Next size={22} strokeWidth={1.5} /></button>
        <div className="sl-d">{slides.map((s, i) => <button key={s.id || i} aria-label={`${i + 1}`} aria-current={i === at} onClick={() => go(i)} />)}</div></>}
    </section>
  );
}
