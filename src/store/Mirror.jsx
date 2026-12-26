import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowLeft, Camera, Download, ImagePlus, X, Minus, Plus } from 'lucide-react';
import { api } from '../lib/api.js';
import { track } from '../lib/track.js';

// Bouquets with a transparent copy can be held; a new one shows its photo until it has one.
const CUT = /^[WEFK]-(0[1-9]|1[0-2])$/;
export const canHold = p => CUT.test(p?.sku || '');
export const cut = p => (canHold(p) ? `/images/cut/${p.sku.toLowerCase()}.webp` : p?.colors[0].images[0]);

const X_ = {
  en: {
    ph: 'Ivory lace, evening hall, something with pearls, under 1,500', label: 'The dress, the place, the colours, your budget', ask: 'Find my bouquet', asking: 'Looking', photo: 'Add a photo of the dress', photoOn: 'Photo added', drop: 'Remove the photo',
    note: 'We do not keep the photo.', tries: ['Small Katb Ketab at home, simple white', 'Navy engagement dress, big wrapped bouquet', 'Garden wedding, soft pinks'], again: 'Start again', yours: 'Three that suit you', all: 'See one in your hands',
    hold: 'See it in your hands', see: 'See this bouquet', cam: 'Use my camera', up: 'Use a photo', back: 'Back to the bouquet', save: 'Save the picture', bigger: 'Bigger', smaller: 'Smaller', move: 'Drag the bouquet to your hands. The picture stays on your phone.', noCam: 'The camera did not open. Allow it in the browser, or use a photo.', next: 'Next bouquet', holdH: 'See it in your hands', bouquet: 'Bouquet', pick: 'Choose another',
  },
  ar: {
    ph: 'دانتيل أوف وايت، قاعة بالليل، حاجة فيها لولي، لحد ١٥٠٠', label: 'الفستان، المكان، الألوان، وميزانيتك', ask: 'لاقيلي بوكيه', asking: 'بندوّر', photo: 'ضيفي صورة الفستان', photoOn: 'الصورة اتضافت', drop: 'شيلي الصورة',
    note: 'مش بنحتفظ بالصورة.', tries: ['كتب كتاب صغير في البيت، أبيض بسيط', 'فستان خطوبة كحلي وبوكيه كبير بلفة', 'فرح في جنينة وبينك هادي'], again: 'ابدأي من الأول', yours: 'تلاتة لايقين عليكي', all: 'شوفي بوكيه في إيدك',
    hold: 'شوفيه في إيدك', see: 'شوفي البوكيه', cam: 'افتحي الكاميرا', up: 'استخدمي صورة', back: 'ارجعي للبوكيه', save: 'احفظي الصورة', bigger: 'كبّري', smaller: 'صغّري', move: 'اسحبي البوكيه لحد إيدك. الصورة بتفضل على موبايلك.', noCam: 'الكاميرا مفتحتش. اسمحيلها من المتصفح أو استخدمي صورة.', next: 'البوكيه اللي بعده', holdH: 'شوفيه في إيدك', bouquet: 'البوكيه', pick: 'اختاري غيره',
  },
};

async function shrink(file, max = 640) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  } finally { URL.revokeObjectURL(url); }
}

export default function Mirror({ ctx, u, title, text, idle = [], first, full }) {
  const { products, lang } = ctx, x = X_[lang], Fwd = lang === 'ar' ? ArrowLeft : ArrowRight;
  const shown = useMemo(() => { const l = idle.map(s => products.find(p => p.sku === s)).filter(Boolean); return l.length ? l : products.slice(0, 5); }, [products, idle.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const [say, setSay] = useState(''), [photo, setPhoto] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [ans, setAns] = useState(null), [i, setI] = useState(0), [mode, setMode] = useState(''), [me, setMe] = useState('');
  const list = first ? [first] : ans ? ans.picks : shown, p = list[i % list.length];
  const video = useRef(null), stream = useRef(null), stage = useRef(null), result = useRef(null);
  const [at, setAt] = useState({ x: 50, y: 62, w: 52 }), pts = useRef(new Map());

  const stop = useCallback(() => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; }, []);
  useEffect(() => stop, [stop]);
  useEffect(() => { if (mode === 'camera' && video.current && stream.current) { video.current.srcObject = stream.current; video.current.play().catch(() => {}); } }, [mode]);

  const ask = async (words = say) => {
    if (busy || (!words.trim() && !photo)) return;
    setBusy(true); setErr(''); leave();
    try {
      const r = await api('/mirror', { method: 'POST', body: { text: words, photo: photo || undefined, lang } });
      const picks = r.picks.map(k => { const q = products.find(z => z.sku === k.sku); return q && { ...q, why: k.why }; }).filter(Boolean);
      if (!picks.length) throw new Error(x.noCam);
      track('Search', {}); setAns({ heard: r.heard, picks }); setI(0);
      setTimeout(() => result.current?.focus({ preventScroll: window.innerWidth > 900 }), 60);
    } catch (e) { setErr(u.said(e.message)); }
    setBusy(false);
  };
  const leave = () => { stop(); setMode(''); setErr(''); };
  const camera = async () => {
    setErr('');
    try { stop(); stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1080 }, height: { ideal: 1440 } }, audio: false }); setMode('camera'); }
    catch { setMode('choose'); setErr(x.noCam); }
  };
  const mine = async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { stop(); setMe(await shrink(f, 1400)); setMode('photo'); setErr(''); } catch { setErr(x.noCam); } };
  const live = mode === 'camera' || mode === 'photo', rest = !ans && !first && !mode;

  // One finger moves the bouquet, two fingers size it.
  const grab = e => { if (!live) return; e.currentTarget.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, [e.clientX, e.clientY]); };
  const drag = e => {
    const m = pts.current; if (!m.has(e.pointerId)) return;
    const old = m.get(e.pointerId), box = stage.current.getBoundingClientRect(), gap = () => { const [a, b] = [...m.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    const was = m.size === 2 ? gap() : 0; m.set(e.pointerId, [e.clientX, e.clientY]);
    if (m.size === 2) { const k = gap() / (was || 1); setAt(s => ({ ...s, w: Math.min(130, Math.max(18, s.w * k)) })); } else setAt(s => ({ ...s, x: Math.min(105, Math.max(-5, s.x + (e.clientX - old[0]) / box.width * 100)), y: Math.min(105, Math.max(-5, s.y + (e.clientY - old[1]) / box.height * 100)) }));
  };
  const drop = e => pts.current.delete(e.pointerId);
  const size = d => setAt(s => ({ ...s, w: Math.min(130, Math.max(18, s.w + d)) }));
  const nudge = e => { const d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key]; if (live && d) { e.preventDefault(); setAt(s => ({ ...s, x: s.x + d[0], y: s.y + d[1] })); } };

  const save = async () => {
    const box = stage.current.getBoundingClientRect(), W = 1080, H = Math.round(W * box.height / box.width), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
    const src = mode === 'camera' ? video.current : Object.assign(new Image(), { src: me }); if (src.decode) await src.decode();
    const sw = src.videoWidth || src.naturalWidth, sh = src.videoHeight || src.naturalHeight, k = Math.max(W / sw, H / sh);
    g.save(); if (mode === 'camera') { g.translate(W, 0); g.scale(-1, 1); } g.drawImage(src, (W - sw * k) / 2, (H - sh * k) / 2, sw * k, sh * k); g.restore();
    const b = Object.assign(new Image(), { src: cut(p) }); await b.decode(); const bw = W * at.w / 100, bh = bw * b.naturalHeight / b.naturalWidth; g.drawImage(b, W * at.x / 100 - bw / 2, H * at.y / 100 - bh / 2, bw, bh);
    g.fillStyle = 'rgba(20,20,20,.62)'; g.fillRect(0, H - 92, W, 92); g.fillStyle = '#fff'; g.font = "38px Caslon, Georgia, serif"; g.textBaseline = 'middle'; g.fillText('Rana Gaber', 40, H - 45); g.textAlign = 'right'; g.font = "28px Instrument, sans-serif"; g.fillText(`${p.name}  ${p.sku}`, W - 40, H - 45);
    c.toBlob(blob => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `rana-gaber-${p.sku}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/jpeg', 0.92);
  };

  return (
    <section className={`mir ${full ? 'mir-full' : ''}`}><div className="mir-in">
      <div className="mir-say">
        {!ans || first ? <>
          <h1>{title}</h1><p className="mir-p">{text}</p>
          {!first && <form onSubmit={e => { e.preventDefault(); ask(); }}>
            <label htmlFor="mir-q">{x.label}</label>
            <div className="mir-box"><textarea id="mir-q" rows="2" maxLength="500" value={say} placeholder={x.ph} onChange={e => setSay(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); } }} />
              <div className="mir-row">{photo ? <span className="mir-ph"><img src={photo} alt="" />{x.photoOn}<button type="button" aria-label={x.drop} onClick={() => setPhoto('')}><X size={16} /></button></span> : <label className="mir-add"><ImagePlus size={19} strokeWidth={1.6} />{x.photo}<input type="file" accept="image/*" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { setPhoto(await shrink(f)); } catch { /* not a picture */ } }} /></label>}
                <button className="btn" disabled={busy || (!say.trim() && !photo)}>{busy ? x.asking : x.ask}</button></div></div>
            {photo && <p className="hint">{x.note}</p>}
            {err && !mode && <p className="oops" role="alert">{err}</p>}
          </form>}
          {!first && <ul className="mir-try">{x.tries.map(q => <li key={q}><button onClick={() => { setSay(q); ask(q); }} disabled={busy}>{q}</button></li>)}</ul>}
          {first && <p className="row-s"><a className="btn" href={u.h(`/products/${first.slug}`)}>{x.see}</a><a className="btn ghost" href={u.h('/bouquets')}>{x.pick}</a></p>}
        </> : <div className="mir-ans" ref={result} tabIndex={-1} aria-live="polite">
          <h1>{x.yours}</h1>{ans.heard && <p className="mir-p">{ans.heard}</p>}
          <ol>{ans.picks.map((q, k) => <li key={q.sku}><button aria-pressed={q.sku === p.sku} onClick={() => setI(k)}><img src={cut(q)} alt="" /><span><b>{u.nameOf(q)}</b><i>{u.money(q.price)}</i><small>{q.why}</small></span></button></li>)}</ol>
          <button className="link" onClick={() => { setAns(null); setI(0); }}>{x.again}</button>
        </div>}
      </div>

      <div className={`mir-r ${rest ? 'rest' : ''} ${busy ? 'busy' : ''}`} >
        <div className={`mir-stage ${live ? 'live' : ''}`} ref={stage}>
          {rest && <img className="mir-photo" src="/images/brand/studio.webp" srcSet="/images/brand/studio.w768.webp 768w, /images/brand/studio.webp 1290w" sizes="(max-width: 900px) 100vw, 55vw" alt={lang === 'ar' ? 'بوكيه ليلي وورد من شغل رانا' : 'A bouquet of lilies and roses by Rana'} fetchPriority="high" />}
          {mode === 'camera' && <video ref={video} playsInline muted />}
          {mode === 'photo' && <img className="mir-me" src={me} alt="" />}
          {!rest && mode !== 'choose' && <img key={`${p.sku}${live}`} className={`mir-b ${canHold(p) ? '' : 'flat'}`} src={cut(p)} alt={`${u.nameOf(p)}، ${u.lineOf(p)}`} draggable="false" tabIndex={live ? 0 : undefined} style={live ? { left: `${at.x}%`, top: `${at.y}%`, width: `${at.w}%` } : undefined} onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} onKeyDown={nudge} />}
          {mode === 'choose' && <div className="mir-ch"><img src={cut(p)} alt="" /><h2>{x.holdH}</h2><div><button className="btn" onClick={camera}><Camera size={19} strokeWidth={1.6} />{x.cam}</button><label className="btn ghost"><ImagePlus size={19} strokeWidth={1.6} />{x.up}<input type="file" accept="image/*" onChange={mine} /></label></div>{err && <p role="alert">{err}</p>}<button className="link" onClick={leave}>{x.back}</button></div>}
        </div>
        {live ? <div className="mir-bar"><p>{x.move}</p><div><button className="ico" aria-label={x.smaller} onClick={() => size(-6)}><Minus size={20} /></button><button className="ico" aria-label={x.bigger} onClick={() => size(6)}><Plus size={20} /></button><button className="btn" onClick={save}><Download size={18} strokeWidth={1.6} />{x.save}</button><button className="link" onClick={leave}>{x.back}</button></div></div>
          : rest ? <button className="btn light mir-try1" onClick={() => setMode('choose')}><Camera size={18} strokeWidth={1.6} />{x.all}</button>
          : mode !== 'choose' && <div className="mir-bar"><p key={p.sku}><b>{u.nameOf(p)}</b><span>{u.money(p.price)}</span></p><div>{canHold(p) && <button className="btn" onClick={() => setMode('choose')}><Camera size={18} strokeWidth={1.6} />{x.hold}</button>}{!first && <a className="more" href={u.h(`/products/${p.slug}`)}>{x.see} <Fwd size={16} /></a>}</div></div>}
      </div>
    </div></section>
  );
}
