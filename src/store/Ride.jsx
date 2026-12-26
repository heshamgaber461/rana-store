// About how much Uber or inDrive costs from each place, on the booking page and the help pages.
import { useState } from 'react';
import { MapPin, LocateFixed } from 'lucide-react';
import { api } from '../lib/api.js';

export function useRide(u, t) {
  const [r, setR] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const ask = async body => { setBusy(true); setErr(''); try { setR(await api('/ride', { method: 'POST', body })); } catch (e) { setR(null); setErr(u.said(e.message)); } setBusy(false); };
  const here = () => {
    if (!navigator.geolocation) { setErr(t.rideNo); return; }
    setBusy(true); setErr('');
    navigator.geolocation.getCurrentPosition(p => ask({ lat: p.coords.latitude, lng: p.coords.longitude }), () => { setBusy(false); setErr(t.rideNo); }, { enableHighAccuracy: true, timeout: 12000 });
  };
  return { r, setR, busy, err, ask, here };
}
export const priceOf = (x, u, t) => (!x ? '' : x.far ? t.rideFar : t.rideAbout(u.money(x.low), u.money(x.high)));
export const pointName = (p, lang) => (lang === 'ar' ? p.ar : p.en);
export const pointPlace = (p, lang) => (lang === 'ar' ? p.addressAr : p.addressEn);

export function RideButtons({ ride, t, go }) {
  return (
    <div className="ride-go">
      <button type="button" className="btn ghost" disabled={ride.busy} onClick={go}><MapPin size={16} /> {ride.busy ? t.rideBusy : t.rideGo}</button>
      <button type="button" className="btn ghost" disabled={ride.busy} onClick={ride.here}><LocateFixed size={16} /> {t.rideHere}</button>
      {ride.err && <em role="alert">{ride.err}</em>}
    </div>
  );
}
export function RideNote({ ride, t }) {
  if (!ride.r) return null;
  return <p className="hint full" role="status">{ride.r.place && <>{t.rideFound} <b>{ride.r.place}</b>. </>}{ride.r.rough && `${t.rideRough} `}{t.rideNote} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© {t.rideMap}</a></p>;
}
// Stands alone on a page.
export function RideBox({ ctx, u }) {
  const { t, lang, settings } = ctx, ride = useRide(u, t), [q, setQ] = useState('');
  if (!settings.ride?.on) return null;
  return (
    <form className="ride" onSubmit={e => { e.preventDefault(); ride.ask({ address: q }); }}>
      <label className="fld">{t.rideAsk}<input value={q} placeholder={t.ridePh} onChange={e => setQ(e.target.value)} /></label>
      <RideButtons ride={ride} t={t} go={() => ride.ask({ address: q })} />
      {ride.r && <ul>{settings.ride.points.map(p => { const x = ride.r.from.find(y => y.id === p.id); return <li key={p.id}><span>{pointName(p, lang)}<small>{pointPlace(p, lang)}</small></span><b>{priceOf(x, u, t)}<small>{t.rideKm(Number(x?.km || 0).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US'))}</small></b></li>; })}</ul>}
      <RideNote ride={ride} t={t} />
    </form>
  );
}
