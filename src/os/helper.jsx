// The helper: today's list, what is missing, questions by voice or typing, and notifications.
import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Check, Mic, Send, Volume2, VolumeX, Bell, BellOff, Flower2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useData, Empty, Drawer, Thumb } from './ui.jsx';
import { getLang } from './lang.js';
import { w } from './studio.jsx';

const waTo = (phone, text) => `https://wa.me/${String(phone || '').replace(/\D/g, '').replace(/^0020|^20/, '').replace(/^0/, '').replace(/^/, '20')}?text=${encodeURIComponent(text)}`;
const TONE = { late: 'red', start: 'amber', finish: 'amber', ready: 'green', unpaid: 'amber' };
const KIND = { late: ['متأخر', 'Late'], start: ['ابدأي', 'Start'], finish: ['خلّصي', 'Finish'], ready: ['سلّمي', 'Deliver'], unpaid: ['الدفع', 'Payment'], address: ['العنوان', 'Address'], thanks: ['شكر', 'Thanks'] };
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function Notify({ notify }) {
  const [on, setOn] = useState(null), [busy, setBusy] = useState(false);
  useEffect(() => { if (!canPush()) return; navigator.serviceWorker.getRegistration().then(async r => setOn(!!(await r?.pushManager.getSubscription()))).catch(() => setOn(false)); }, []);
  const iphone = /iphone|ipad/i.test(navigator.userAgent);
  if (!canPush()) return <p className="os-muted">{iphone ? w('على الآيفون: نزّلي السيستم على الشاشة الرئيسية الأول، وافتحيه من أيقونته، وبعدها شغّلي الإشعارات.', 'On iPhone: add the system to the Home Screen, open it from its icon, then turn this on.') : w('المتصفح ده مش بيدعم الإشعارات.', 'This browser has no notifications.')}</p>;
  const turn = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      if (on) { const s = await reg.pushManager.getSubscription(); if (s) { await api('/admin/helper/push', { method: 'POST', body: { off: true, sub: { endpoint: s.endpoint } } }); await s.unsubscribe(); } setOn(false); notify(w('الإشعارات اتقفلت على الجهاز ده', 'Notifications are off here')); } else {
        if (await Notification.requestPermission() !== 'granted') throw new Error(w('المتصفح مانع الإشعارات. دوسي على القفل جنب العنوان واسمحي بيها.', 'The browser blocks notifications. Allow them from the lock next to the address.'));
        const { key } = await api('/admin/helper/push'), s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
        const r = await api('/admin/helper/push', { method: 'POST', body: { sub: s.toJSON() } }); setOn(true); notify(r.sent ? w('اشتغلت، وبعتنالك إشعار تجربة', 'On. A test notification was sent') : w('اتحفظت، بس إشعار التجربة ماوصلش', 'Saved, but the test did not go out'), r.sent ? 'ok' : 'err');
      }
    } catch (e) { notify(e.message, 'err'); }
    setBusy(false);
  };
  return <button className={`os-btn ${on ? 'os-btn-ghost' : ''}`} disabled={busy || on === null} onClick={turn}>{on ? <BellOff size={15} /> : <Bell size={15} />} {on ? w('اقفلي الإشعارات هنا', 'Turn off here') : w('شغّلي الإشعارات على الجهاز ده', 'Notify me on this device')}</button>;
}

export function Helper({ notify }) {
  const [d, reload] = useData('/admin/helper');
  if (!d) return <div className="os-loading" />;
  const done = async t => { try { await api('/admin/helper/done', { method: 'POST', body: { id: t.id } }); reload(); } catch (e) { notify(e.message, 'err'); } };
  const ar = getLang() === 'ar';
  return (
    <>
      <div className="os-head"><div><h1>{w('المطلوب', 'To do')}</h1></div></div>
      <div className="os-cols">
        <section className="os-card os-span2 os-flush">
          <div className="os-card-head os-pad"><h2>{w('وراكي دلوقتي', 'Now')}</h2><span className="os-muted">{d.tasks.length}</span></div>
          {!d.tasks.length ? <Empty>{w('مفيش حاجة مستعجلة.', 'Nothing urgent.')}</Empty> : <ul className="hp-list">{d.tasks.map(t => <li key={t.id}>
            <a href={`#/os/orders/${t.order}`}><Thumb src={t.image} size={48} /><span className="g"><b>{t.who} · <bdi>{t.order}</bdi></b><small>{ar ? t.ar : t.en}</small></span><em className={`hp-k ${TONE[t.kind] || ''}`}>{w(...(KIND[t.kind] || ['', '']))}</em></a>
            <span className="os-row">{t.say && <a className="os-btn os-btn-ghost os-btn-sm" href={waTo(t.phone, t.say[ar ? 0 : 1])} target="_blank" rel="noreferrer"><MessageCircle size={14} /> {w('واتساب', 'WhatsApp')}</a>}<button className="os-btn os-btn-ghost os-btn-sm" onClick={() => done(t)}><Check size={14} /> {w('خلاص', 'Done')}</button></span></li>)}</ul>}
        </section>
        <div className="hp-side">
          <section className="os-card"><div className="os-card-head"><h2>{w('محتاج يكمل', 'Missing')}</h2></div>
            {!d.gaps.length ? <p className="os-muted">{w('كله مكتمل.', 'All complete.')}</p> : <ul className="hp-gaps">{d.gaps.map(g => <li key={g.id}><a href={g.href}><b>{g.n}</b><span>{ar ? g.ar : g.en}{g.list.length > 0 && <small>{g.list.join('، ')}</small>}</span></a></li>)}</ul>}</section>
          <section className="os-card"><div className="os-card-head"><h2>{w('إشعارات الموبايل', 'Phone notifications')}</h2></div><p className="os-muted">{w('أوردر جديد من الموقع، ولستة الصبح، حتى والسيستم مقفول.', 'New website orders and the morning list, even when closed.')}</p><Notify notify={notify} /></section>
        </div>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- ask, from any screen */
const Rec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export function Ask({ notify }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(''), [log, setLog] = useState([]), [busy, setBusy] = useState(false), [hear, setHear] = useState(false), [talk, setTalk] = useState(false);
  const end = useRef(null), rec = useRef(null), ar = getLang() === 'ar';
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [log, busy]);
  useEffect(() => { if (open && !log.length) ask('', true); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const speak = text => { try { const u = new SpeechSynthesisUtterance(text); u.lang = ar ? 'ar-EG' : 'en-US'; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch { /* no voice here */ } };
  const ask = async (text = q, hello) => {
    if ((!text.trim() && !hello) || busy) return;
    setQ(''); setBusy(true); if (!hello) setLog(l => [...l, { me: text }]);
    try { const r = await api('/admin/helper/ask', { method: 'POST', body: { text: hello ? 'help' : text, lang: getLang() } }); setLog(l => [...l, r]); if (talk && !hello) speak(r.say); if (r.go) { window.location.hash = r.go; setOpen(false); } } catch (e) { setLog(l => [...l, { say: e.message }]); }
    setBusy(false);
  };
  const listen = () => {
    if (hear) { rec.current?.stop(); return; }
    const r = rec.current = new Rec(); r.lang = ar ? 'ar-EG' : 'en-US'; r.interimResults = true; let said = '';
    r.onresult = e => { said = [...e.results].map(x => x[0].transcript).join(' '); setQ(said); };
    r.onerror = e => { if (e.error === 'not-allowed') notify(w('اسمحي بالميكروفون من المتصفح.', 'Allow the microphone in the browser.'), 'err'); };
    r.onend = () => { setHear(false); if (said.trim()) ask(said); }; r.start(); setHear(true);
  };
  const act = async (a, i) => {
    setLog(l => l.map((x, k) => (k === i ? { ...x, act: undefined } : x))); setBusy(true);
    try { await api(a.path, { method: a.method, body: a.body }); setLog(l => [...l, { say: w('تم.', 'Done.') }]); } catch (e) { setLog(l => [...l, { say: e.message }]); }
    setBusy(false);
  };
  return (
    <>
      <button className="hp-fab" onClick={() => setOpen(true)} aria-label={w('اسألي وردة', 'Ask Warda')}><Flower2 size={22} strokeWidth={1.7} /><span>{w('اسألي وردة', 'Ask Warda')}</span></button>
      {open && <Drawer title={w('وردة', 'Warda')} sub={w('بتجاوب من بيانات السيستم', 'Answers from your own data')} onClose={() => { rec.current?.stop(); setOpen(false); }}>
        <div className="hp-chat" aria-live="polite">{log.map((m, i) => (m.me ? <p key={i} className="me">{m.me}</p> : <div key={i} className="it"><p>{m.say}</p>
          {m.rows?.length > 0 && <ul>{m.rows.map((r, k) => <li key={k}>{r.href ? <a href={r.href} onClick={() => setOpen(false)}>{r.image && <Thumb src={r.image} size={38} />}<span><b>{r.title}</b>{r.sub && <small>{r.sub}</small>}</span></a> : <span className="row">{r.image && <Thumb src={r.image} size={38} />}<span><b>{r.title}</b>{r.sub && <small>{r.sub}</small>}</span></span>}</li>)}</ul>}
          {m.ask && <div className="hp-try">{m.ask.map(x => <button key={x} onClick={() => ask(x)}>{x}</button>)}</div>}
          {m.act && <div className="os-row"><button className="os-btn os-btn-sm" onClick={() => act(m.act, i)}>{m.act.label}</button><button className="os-btn os-btn-ghost os-btn-sm" onClick={() => setLog(l => l.map((x, k) => (k === i ? { ...x, act: undefined } : x)))}>{w('لأ', 'No')}</button></div>}
          {m.more && <a className="os-link" href={m.more} onClick={() => setOpen(false)}>{w('شوفي الكل', 'See all')}</a>}</div>))}{busy && <p className="wait">…</p>}<i ref={end} /></div>
        <form className="hp-in" onSubmit={e => { e.preventDefault(); ask(); }}>
          <input className="os-input" value={q} autoFocus onChange={e => setQ(e.target.value)} placeholder={hear ? w('سامعاكي…', 'Listening…') : w('اكتبي سؤالك', 'Type a question')} />
          {Rec && <button type="button" className={`os-ibtn ${hear ? 'on' : ''}`} onClick={listen} aria-label={w('اتكلمي', 'Speak')}><Mic size={18} /></button>}
          <button type="button" className={`os-ibtn ${talk ? 'on' : ''}`} onClick={() => { setTalk(!talk); window.speechSynthesis?.cancel(); }} aria-label={w('ترد بصوت', 'Read answers aloud')}>{talk ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
          <button className="os-ibtn" disabled={busy || !q.trim()} aria-label={w('ابعتي', 'Send')}><Send size={18} /></button>
        </form>
      </Drawer>}
    </>
  );
}
