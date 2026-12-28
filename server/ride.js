// Delivery with Uber or inDrive: the client writes her address, pastes a Google Maps link or
// shares her location, and sees about how much the car costs from each pickup point.
// She pays the driver. The rates are the owner's, in Settings > Booking.
export const DEFAULT_RIDE = {
  on: true, base: 20, perKm: 5, min: 50, spread: 45, maxKm: 300,
  points: [
    { id: 'cairo', en: 'New Cairo', ar: 'التجمع الخامس', addressEn: 'South 90th Street, El Narges, Fifth Settlement', addressAr: 'التسعين الجنوبي، حي النرجس', lat: 30.0254, lng: 31.4599 },
    { id: 'suez', en: 'Suez', ar: 'السويس', addressEn: 'El Salam 1, University Street', addressAr: 'السلام ١، شارع الجامعة', lat: 30.0064, lng: 32.4901 },
  ],
};
const EGYPT = (lat, lng) => lat > 21.5 && lat < 32 && lng > 24.5 && lng < 37.2;
// Places the driver does not go to. The owner turns each governorate on or off; the map is cut roughly,
// and only where all the governorates of that side are off.
const SIDES = [
  [['North Sinai', 'South Sinai'], (lat, lng) => lng > 32.62],
  [['Matrouh'], (lat, lng) => lng < 29.35],
  [['Beni Suef', 'Minya', 'Asyut', 'Sohag', 'Qena', 'Luxor', 'Aswan', 'Red Sea', 'New Valley'], (lat, lng) => lat < 29.2 && !(lng < 30.95 && lat > 29.05)],
];
export function noGo(zones, to) {
  const off = a => !!(zones || []).find(z => z.area === a)?.off;
  return Number.isFinite(to?.lat) && Number.isFinite(to?.lng) && SIDES.some(([areas, inside]) => areas.every(off) && inside(to.lat, to.lng));
}
const digits = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const rad = d => d * Math.PI / 180;
export function km(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2, line = 12742 * Math.asin(Math.sqrt(h));
  return line * (line < 30 ? 1.35 : 1.25);   // roads are longer than a straight line
}
const ten = n => Math.round(n / 10) * 10;
export function rideFrom(ride, to) {
  return ride.points.map(p => {
    const d = Math.max(1, Math.round(km(p, to)));
    if (d > ride.maxKm) return { id: p.id, km: d, far: true };
    const low = Math.max(ride.min, ride.base + ride.perKm * d);
    return { id: p.id, km: d, low: ten(low), high: ten(low * (1 + ride.spread / 100)) };
  });
}

// "30.02, 31.45", or the address of a Google Maps page.
export function readPoint(text) {
  const s = digits(decodeURIComponent(String(text || '').replace(/%(?![0-9a-f]{2})/gi, '%25')));
  for (const re of [/!3d(-?\d{1,2}\.\d{2,})!4d(-?\d{1,3}\.\d{2,})/, /[?&](?:q|query|ll|destination|center)=(?:loc:)?(-?\d{1,2}\.\d{2,}),\+?\s*(-?\d{1,3}\.\d{2,})/, /@(-?\d{1,2}\.\d{2,}),(-?\d{1,3}\.\d{2,})/, /\/(?:search|place|dir)\/(-?\d{1,2}\.\d{2,}),\+?\s*(-?\d{1,3}\.\d{2,})/, /^\s*(-?\d{1,2}\.\d{2,})\s*[,،]\s*(-?\d{1,3}\.\d{2,})\s*$/]) {
    const m = re.exec(s); if (m && EGYPT(+m[1], +m[2])) return { lat: +m[1], lng: +m[2] };
  }
  return null;
}
const MAPS = /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.|maps\.)?google\.com(?:\.eg)?\/maps)[^\s]*/i;
async function openMapsLink(url, get) {
  // Only Google Maps addresses are followed, step by step.
  for (let i = 0, at = url; i < 5; i++) {
    const p = readPoint(at); if (p) return p;
    if (!MAPS.test(at)) return null;
    const r = await get(at, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0' } });
    const next = r.headers.get('location');
    if (!next) return readPoint((await r.text()).slice(0, 400000).match(/https:\\?\/\\?\/[^"']*(?:@|!3d)-?\d[^"']*/)?.[0] || '');
    at = new URL(next, at).toString();
  }
  return null;
}

const seen = new Map();
async function search(q, get, site) {
  if (seen.has(q)) return seen.get(q);
  const r = await get(`https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=eg&limit=1&accept-language=ar&q=${encodeURIComponent(q)}`, { headers: { 'user-agent': `RanaGaberStore/1.0 (${site})`, referer: site }, cf: { cacheTtl: 2592000, cacheEverything: true } });
  if (!r.ok) throw new Error(`map ${r.status}`);
  const x = (await r.json())[0], out = x && EGYPT(+x.lat, +x.lon) ? { lat: +x.lat, lng: +x.lon, place: x.display_name.split(/[,،]\s*/).filter(p => !/^\d+$/.test(p) && p !== 'مصر').slice(0, 3).join('، ') } : null;
  if (seen.size > 500) seen.clear();
  seen.set(q, out);
  return out;
}
// A full street address often is not on the map, so the search widens: street, then district, then city.
async function findAddress(text, area, get, site) {
  const clean = digits(text).replace(/(عمار[ةه]|العمار[ةه]|شق[ةه]|الدور|دور|رقم|برج|building|bldg|flat|apartment|floor|apt)\.?\s*[\w\u0621-\u064a]*\s*\d*/gi, ' ').replace(/\s+/g, ' ').trim();
  const parts = clean.split(/\s*[,،\-–\n]\s*/).filter(p => p.length > 1), tries = [];
  for (let i = 0; i < Math.min(parts.length, 3); i++) tries.push([...parts.slice(i), area].filter(Boolean).join(' '));
  if (parts.length === 1) { const w = parts[0].split(' '); if (w.length > 2) tries.push([w.slice(-2).join(' '), area].filter(Boolean).join(' ')); }
  if (area) tries.push(area);
  for (const [i, q] of [...new Set(tries)].slice(0, 4).entries()) {
    if (i) await new Promise(r => setTimeout(r, 1050));   // the map service allows one search a second
    const hit = await search(q, get, site);
    if (hit) return { ...hit, rough: q === area || i > 1 };
  }
  return null;
}

export function mountRide(app, { wrap, getDb, tooMany, ipOf, get = (...a) => fetch(...a), site = 'https://rana-store.pages.dev' }) {
  app.post('/api/ride', wrap(async (req, res) => {
    const b = req.body || {}, text = String(b.address || '').trim().slice(0, 600), area = String(b.area || '').trim().slice(0, 60);
    const { ride, deliveryZones: zones } = (await getDb()).settings;
    if (!ride?.on) return res.status(404).json({ error: 'Not found' });
    if (tooMany(`ride:${ipOf(req)}`, 25, 10 * 60 * 1000)) return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
    let to = null;
    if (Number.isFinite(b.lat) && Number.isFinite(b.lng)) { if (EGYPT(b.lat, b.lng)) to = { lat: b.lat, lng: b.lng }; } else if (!text && !area) return res.status(400).json({ error: 'Please write your address first.' });
    else {
      try { const link = MAPS.exec(text)?.[0]; to = readPoint(text) || (link ? await openMapsLink(link, get) : await findAddress(text, area, get, site)); }
      catch (e) { console.error('ride', String(e?.message || e).slice(0, 120)); return res.status(503).json({ error: 'We cannot open the map now. We will tell you the delivery price on WhatsApp.' }); }
    }
    if (!to) return res.status(404).json({ error: 'We did not find this place. Write the area and the city, or use your location.' });
    res.json({ lat: Math.round(to.lat * 1e5) / 1e5, lng: Math.round(to.lng * 1e5) / 1e5, place: to.place || '', rough: !!to.rough, from: noGo(zones, to) ? rideFrom(ride, to).map(x => ({ id: x.id, km: x.km, far: true })) : rideFrom(ride, to) });
  }));
}

// What is kept on an order. The price is worked out again here, not taken from the browser.
export function rideForOrder(ride, r) {
  if (!ride?.on || !r) return undefined;
  let p = ride.points.find(x => x.id === r.from) || ride.points[0]; const ok = Number.isFinite(r.lat) && Number.isFinite(r.lng) && EGYPT(r.lat, r.lng);
  // Too far from the place she chose but not from the other one: the other one sends it.
  if (ok) { const all = rideFrom(ride, r); if (all.find(x => x.id === p.id).far) p = ride.points.find(x => !all.find(y => y.id === x.id).far) || p; }
  return { from: p.id, ...(ok ? { lat: r.lat, lng: r.lng, place: String(r.place || '').replace(/[<>\u0000-\u001f]/g, ' ').slice(0, 160), ...rideFrom(ride, r).find(x => x.id === p.id), id: undefined } : {}) };
}
export function cleanRide(old, b) {
  const n = (v, d, lo, hi) => (v === undefined || v === '' || !Number.isFinite(Number(v)) ? d : Math.max(lo, Math.min(hi, Number(v))));
  return { ...old, on: b.on === undefined ? old.on : !!b.on, base: n(b.base, old.base, 0, 2000), perKm: n(b.perKm, old.perKm, 0, 500), min: n(b.min, old.min, 0, 5000), spread: n(b.spread, old.spread, 0, 200), maxKm: n(b.maxKm, old.maxKm, 1, 1500) };
}
