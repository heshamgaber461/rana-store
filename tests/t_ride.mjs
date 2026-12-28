// Distance, prices, map links and addresses, with a pretend map service.
import express from 'express'; import { noGo, mountRide, readPoint, rideFrom, km, DEFAULT_RIDE } from '../server/ride.js';
let ok = 0, bad = 0; const t = (n, v) => { v ? ok++ : (bad++, console.log('FAILED', n)); };
t('point', readPoint('30.0254, 31.4599')?.lat === 30.0254 && readPoint('٣٠.٠٢٥٤، ٣١.٤٥٩٩')?.lng === 31.4599 && !readPoint('شارع 9') && !readPoint('48.85, 2.35'));
t('links', readPoint('https://www.google.com/maps/place/X/@30.1,31.2,17z/data=!3d30.12345!4d31.54321').lat === 30.12345 && readPoint('https://maps.google.com/?q=29.97,32.53').lng === 32.53 && readPoint('https://www.google.com/maps/search/30.0444,+31.2357').lat === 30.0444);
const [c, s] = DEFAULT_RIDE.points; t('New Cairo to Suez is about 115 to 140 km', km(c, s) > 110 && km(c, s) < 140);
t('shortest ride', rideFrom(DEFAULT_RIDE, c)[0].low === 50); t('too far', rideFrom(DEFAULT_RIDE, { lat: 24.09, lng: 32.9 }).every(x => x.far));
const asked = []; const reply = (o, h = {}) => ({ ok: true, status: 200, headers: new Headers(h), json: async () => o, text: async () => '' });
const get = async (u, o) => { asked.push([u, o]); if (/goo\.gl/.test(u)) return reply(null, { location: /evil/.test(u) ? 'https://10.0.0.1/x' : 'https://www.google.com/maps/place/A/@30.05,31.24,15z' }); const q = decodeURIComponent(/q=(.*)$/.exec(u)?.[1] || ''); return reply(q === 'المعادي القاهرة' ? [{ lat: '29.96', lon: '31.26', display_name: 'المعادي, القاهرة, 11431, مصر' }] : q === 'القاهرة' ? [{ lat: '30.04', lon: '31.23', display_name: 'القاهرة, مصر' }] : []); };
const app = express(); app.use(express.json()); mountRide(app, { wrap: f => f, getDb: async () => ({ settings: { ride: DEFAULT_RIDE } }), tooMany: () => 0, ipOf: () => 'x', get });
const srv = await new Promise(r => { const x = app.listen(0, () => r(x)); }), ask = async b => { const r = await fetch(`http://localhost:${srv.address().port}/api/ride`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, ...(await r.json()) }; };
let r = await ask({ address: 'عمارة ٥ شارع كذا، المعادي', area: 'القاهرة' }); t('widens to the district', r.lat === 29.96 && r.place === 'المعادي، القاهرة' && !r.rough); t('names the shop to the map service', asked[0][1].headers['user-agent'].includes('RanaGaberStore'));
r = await ask({ address: 'مكان مش موجود', area: 'القاهرة' }); t('falls back to the city and says so', r.lat === 30.04 && r.rough);
r = await ask({ address: 'مكاني https://maps.app.goo.gl/AbC123' }); t('short link', r.lat === 30.05);
const n = asked.length; r = await ask({ address: 'https://maps.app.goo.gl/evil' }); t('never follows a link outside Google Maps', r.status === 404 && asked.length === n + 1);
{ const { DEFAULT_ZONES: Z } = await import('../server/model.js');
const P={Suez:[29.97,32.55,0],SuezSalam:[30.006,32.49,0],Sokhna:[29.6,32.34,0],Ismailia:[30.6,32.27,0],PortSaid:[31.26,32.3,0],PortFouad:[31.24,32.33,0],QantaraEast:[30.85,32.33,0],Alex:[31.2,29.9,0],BorgArab:[30.9,29.55,0],Agami:[31.1,29.76,0],Damietta:[31.42,31.81,0],Mansoura:[31.04,31.38,0],Fayoum:[29.31,30.84,0],Giza:[29.98,31.13,0],Oct:[29.94,30.92,0],Badrashin:[29.85,31.27,0],
BeniSuef:[29.07,31.1,1],Minya:[28.1,30.75,1],Assiut:[27.18,31.18,1],Aswan:[24.09,32.9,1],Hurghada:[27.26,33.81,1],Zafarana:[29.11,32.65,1],Gouna:[27.4,33.68,1],RasSudr:[29.59,32.71,1],Sharm:[27.92,34.33,1],Arish:[31.13,33.8,1],Taba:[29.49,34.9,1],Alamein:[30.83,28.95,1],Matrouh:[31.35,27.24,1],Kharga:[25.45,30.55,1],Siwa:[29.2,25.52,1],StCath:[28.56,33.95,1],Zenima:[29.04,33.11,1]};
for (const [k, [lat, lng, x]] of Object.entries(P)) t(`${k} ${x ? 'off' : 'on'}`, +noGo(Z, { lat, lng }) === x); t('all on', !noGo(Z.map(z => ({ ...z, off: false })), { lat: 24, lng: 32.9 })); }
srv.close(); console.log(bad ? `${bad} FAILED` : `ALL OK RIDE (${ok})`);
