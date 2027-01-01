// Data model shared by the API server and the offline demo build.
import wording from './seed/wording.js';
import wording3 from './seed/wording3.js';
import { DEFAULT_RIDE } from './ride.js';
import { assignBarcodes } from './barcode.js';
import { defaultSite, defaultPages } from '../src/lib/content.js';
export const LOCATIONS = [
  { id: 'SHR', name: 'Studio', short: 'Studio', city: 'Suez', sellable: true, pickup: true },
  { id: 'WH', name: 'Materials store', short: 'Materials', city: 'Suez', sellable: false, pickup: false },
];

export const ROLES = {
  developer: 'Developer',
  owner: 'Owner',
  staff: 'Workshop team',
  sales: 'Bookings and sales',
  accountant: 'Accountant',
};

// Developer and owner see everything, the website controls included.
// Everyone else works in Stock only.
export const ROLE_ACCESS = {
  developer: ['*'],
  owner: ['*'],
  staff: ['orders', 'materials', 'stock', 'labels'],
  sales: ['today', 'orders', 'calendar', 'pos', 'shift', 'quotes', 'credit', 'returns', 'customers', 'invoices', 'labels'],
  accountant: ['today', 'shift', 'credit', 'boxes', 'insights', 'accounting', 'money', 'invoices', 'purchasing', 'reports'],
};
export const FULL_ROLES = ['developer', 'owner'];

// First account. It has no password here, so nobody can sign in with it until one is
// set directly in the database. It must then be changed at first sign-in.
export const FIRST_ADMIN = {
  id: 'U-1001', username: 'admin', name: 'رانا جابر', role: 'owner', active: true,
  salt: '', hash: '', iter: 100000,
  mustChange: true, createdAt: '2026-12-26T00:00:00.000Z',
};

const I = sku => `/images/catalog/${sku.toLowerCase()}.webp`;
// The wide opening pictures.
export const DEFAULT_BANNER = [
  { id: 'wedding', image: '/images/brand/slide-wedding.webp', images: [], title: 'For your wedding', titleAr: 'ليوم فرحك', text: '', textAr: '', cta: 'See the bouquets', ctaAr: 'شوفي البوكيهات', href: '/wedding' },
  { id: 'brides', image: '/images/brand/slide-garden.webp', images: [], title: 'Our brides', titleAr: 'عرايسنا', text: '', textAr: '', cta: 'See the photos', ctaAr: 'شوفي الصور', href: '/brides' },
  { id: 'engagement', image: '/images/brand/slide-engagement.webp', images: [], title: 'For your engagement', titleAr: 'لخطوبتك', text: '', textAr: '', cta: 'See the bouquets', ctaAr: 'شوفي البوكيهات', href: '/engagement' },
  { id: 'katb-ketab', image: '/images/brand/slide-katb.webp', images: [], title: 'For your Katb Ketab', titleAr: 'لكتب كتابك', text: '', textAr: '', cta: 'See the bouquets', ctaAr: 'شوفي البوكيهات', href: '/katb-ketab' },
  { id: 'fatiha', image: '/images/brand/slide-fatiha.webp', images: [], title: 'For your Fatiha', titleAr: 'لقراية فاتحتك', text: '', textAr: '', cta: 'See the bouquets', ctaAr: 'شوفي البوكيهات', href: '/fatiha' },
  { id: 'all', image: '/images/brand/slide-roses.webp', images: [], title: 'Made by hand, for your day', titleAr: 'معمول بالإيد ليومك', text: '', textAr: '', cta: 'All bouquets', ctaAr: 'كل البوكيهات', href: '/bouquets' },
];

export const DEFAULT_CATEGORIES = [
  { id: 'wedding', en: 'Wedding', ar: 'الفرح', visible: true, image: I('W-01') },
  { id: 'engagement', en: 'Engagement', ar: 'الخطوبة', visible: true, image: I('E-10') },
  { id: 'fatiha', en: 'Fatiha', ar: 'قراية الفاتحة', visible: true, image: I('F-04') },
  { id: 'katb-ketab', en: 'Katb Ketab', ar: 'كتب الكتاب', visible: true, image: I('K-08') },
];

// Homepage blocks in the order they show. Each can be hidden.
export const HOME_BLOCKS = {
  brides: 'Our brides', mirror: 'Find my bouquet',
  banner: 'Opening slider', categories: 'Shop by occasion', picks: 'Picked bouquets', tones: 'Shop by colour', how: 'How booking works', faq: 'Questions', contact: 'WhatsApp band',
};
export const DEFAULT_HOME = [['banner', 1], ['categories', 1], ['picks', 1], ['brides', 1], ['mirror', 1], ['tones', 1], ['how', 0], ['faq', 0], ['contact', 0]].map(([id, on]) => ({ id, on: !!on }));

// Every governorate. The fee starts empty: until the owner types it, the website says
// the delivery fee is confirmed on WhatsApp, and the order waits for it.
// Too far for the driver: Upper Egypt, Sinai, the Red Sea, Matrouh and the New Valley.
const FAR = ['Beni Suef', 'Minya', 'Asyut', 'Sohag', 'Qena', 'Luxor', 'Aswan', 'Red Sea', 'South Sinai', 'North Sinai', 'Matrouh', 'New Valley'];
export const DEFAULT_ZONES = [
  ['Suez', 'السويس'], ['Cairo', 'القاهرة'], ['Giza', 'الجيزة'], ['Alexandria', 'الإسكندرية'], ['Ismailia', 'الإسماعيلية'], ['Port Said', 'بورسعيد'], ['Qalyubia', 'القليوبية'], ['Sharqia', 'الشرقية'], ['Dakahlia', 'الدقهلية'],
  ['Gharbia', 'الغربية'], ['Monufia', 'المنوفية'], ['Beheira', 'البحيرة'], ['Kafr El Sheikh', 'كفر الشيخ'], ['Damietta', 'دمياط'], ['Faiyum', 'الفيوم'], ['Beni Suef', 'بني سويف'], ['Minya', 'المنيا'], ['Asyut', 'أسيوط'],
  ['Sohag', 'سوهاج'], ['Qena', 'قنا'], ['Luxor', 'الأقصر'], ['Aswan', 'أسوان'], ['Red Sea', 'البحر الأحمر'], ['South Sinai', 'جنوب سيناء'], ['North Sinai', 'شمال سيناء'], ['Matrouh', 'مطروح'], ['New Valley', 'الوادي الجديد'],
].map(([area, ar]) => ({ area, ar, fee: null, days: '', ...(FAR.includes(area) ? { off: true } : {}) }));

export const DEFAULT_BOOKING = { depositPct: 100, leadDays: 3, maxPerDay: 0, blocked: [] };

// Brings a saved database up to the current shape without touching orders,
// stock or clients.
// Texts that were made simpler: a saved text changes only if the owner has not edited it.
function newWording(db) {
  const walk = o => { for (const k of Object.keys(o || {})) { const v = o[k]; if (typeof v === 'string') { if (Object.hasOwn(wording.text, v)) o[k] = wording.text[v]; } else if (v && typeof v === 'object') walk(v); } };
  walk(db.settings.site); walk(db.settings.pages);
  for (const p of db.products || []) for (const [k, [was, now]] of Object.entries(wording.products[p.sku] || {})) if (p[k] === was) p[k] = now;
}
// Occasions as Rana sorts them in her own albums: wrapped bouquets are for the Fatiha in every
// colour, hand-tied colours are for engagements, white hand-tied ones for Katb Ketab and weddings.
export const HER_ORDER = {
  fatiha: ['E-01', 'E-02', 'E-03', 'E-04', 'E-05', 'E-07', 'E-08', 'E-11', 'E-12', 'K-03', 'K-04', 'K-11', 'W-08'], engagement: ['F-03', 'K-02'],
};
export const ALSO_WEDDING = ['K-01', 'K-05', 'K-06', 'K-07', 'K-08', 'K-09', 'K-10', 'K-12'];
export const SOCIAL = [
  { name: 'Facebook', url: 'https://www.facebook.com/rrana.gaber' }, { name: 'Facebook group', url: 'https://www.facebook.com/groups/1598520600401171/' }, { name: 'Instagram', url: 'https://www.instagram.com/rana.gaber.wedding.accessories/' }, { name: 'TikTok', url: 'https://www.tiktok.com/@ranagaberr' }, { name: 'X', url: 'https://x.com/rana_gaber1990' },
];
export function sortProducts(products) {
  for (const p of products || []) {
    for (const [cat, list] of Object.entries(HER_ORDER)) if (list.includes(p.sku)) p.category = cat;
    if (ALSO_WEDDING.includes(p.sku) && p.category === 'katb-ketab') p.also = ['wedding'];
  }
}
function herOrder(db) {
  const s = db.settings; sortProducts(db.products);
  s.home = DEFAULT_HOME.map(x => ({ ...x }));
  const c = s.categories?.find(x => x.id === 'engagement'); if (c?.image?.includes('/e-05')) c.image = I('E-10');
  if (s.site?.footer) { const have = s.site.footer.social || []; s.site.footer.social = [...SOCIAL, ...have.filter(x => x.url && !SOCIAL.some(y => new URL(y.url).pathname.replace(/\/$/, '') === (() => { try { return new URL(x.url).pathname.replace(/\/$/, ''); } catch { return ''; } })()))].slice(0, 8); }
}
// The full price is paid with InstaPay at booking, and the client pays the driver.
function payFirst(db) {
  const s = db.settings, walk = o => { for (const k of Object.keys(o || {})) { const v = o[k]; if (typeof v === 'string') { if (Object.hasOwn(wording3, v)) o[k] = wording3[v]; } else if (v && typeof v === 'object') walk(v); } };
  walk(s.site); walk(s.pages);
  if (s.booking?.depositPct === 40) s.booking.depositPct = 100;
  const insta = s.till?.accounts?.find(a => a.method === 'instapay');
  if (insta && !insta.number) insta.number = '01110355674';
  if (Array.isArray(s.pages)) {
    const fresh = defaultPages(), help = s.pages.find(p => p.id === 'delivery');
    if (help && !help.blocks.some(b => b.type === 'ride')) help.blocks.splice(2, 0, { id: 'd2r', type: 'ride' });
    s.pages.unshift(...fresh.filter(p => p.guide && !s.pages.some(x => x.id === p.id || x.path === p.path)));
  }
  const cols = s.site?.footer?.columns;
  if (cols && cols.length < 4 && !cols.some(c => c.auto === 'guides')) cols.push(...defaultSite().footer.columns.filter(c => c.auto === 'guides'));
}
// Raise this with every change that rewrites saved data.
export const DATA_SHAPE = 12;
export function migrate(db, media = []) {
  let changed = false;
  if (((db.meta ||= {}).wording || 1) < 2) { if (db.settings) newWording(db); db.meta.wording = 2; changed = true; }
  if (db.meta.wording < 3) { if (db.settings) payFirst(db); db.meta.wording = 3; changed = true; }
  // Three days are enough to make a bouquet.
  if (db.meta.wording < 4) { if (db.settings?.booking?.leadDays === 7) db.settings.booking.leadDays = 3; db.meta.wording = 4; changed = true; }
  if (db.meta.wording < 5) { if (db.settings) herOrder(db); db.meta.wording = 5; changed = true; }
  // Her second number, for calls.
  if (db.meta.wording < 6) { const v = db.settings?.site?.footer?.visit; if (v && v.phone === '01110355674') v.phone = '01110355674 / 01094789280'; db.meta.wording = 6; changed = true; }
  // The same number is on WhatsApp too. InstaPay stays on the first one.
  if (db.meta.wording < 7) { const v = db.settings?.site?.footer?.visit; if (v && v.whatsapp === '01110355674') v.whatsapp = '01110355674 / 01094789280'; db.meta.wording = 7; changed = true; }
  // The store's WhatsApp buttons open the second number.
  if (db.meta.wording < 8) { const b = db.settings?.boutique; if (b && b.whatsapp === '01110355674') b.whatsapp = '01094789280'; db.meta.wording = 8; changed = true; }
  // Visits are counted only after a yes, and the privacy page says so.
  if (db.meta.wording < 9) {
    const now = defaultPages().find(p => p.id === 'privacy').blocks[0], b = db.settings?.pages?.find?.(p => p.id === 'privacy')?.blocks?.find(x => x.id === 'p1');
    if (b?.en?.includes('Our site can use Meta, TikTok and Google tools')) { b.en = now.en; b.ar = now.ar; }
    db.meta.wording = 9; changed = true;
  }
  // The rule for cancelling: all the money back until 3 days before the day.
  if (db.meta.wording < 10) {
    const pages = db.settings?.pages, fresh = defaultPages();
    if (Array.isArray(pages) && !pages.some(p => p.id === 'returns' || p.path === '/help/returns')) {
      pages.splice(pages.findIndex(p => p.id === 'delivery') + 1 || pages.length, 0, fresh.find(p => p.id === 'returns'));
      const faq = pages.find(p => p.id === 'faq'), q = fresh.find(p => p.id === 'faq').blocks.find(b => b.id === 'q7');
      if (faq && !faq.blocks.some(b => b.id === 'q7')) faq.blocks.splice(Math.max(0, faq.blocks.findIndex(b => b.id === 'q6')), 0, q);
    }
    db.meta.wording = 10; changed = true;
  }
  // Far governorates are off, and the shop no longer says "all over Egypt".
  if (db.meta.wording < 11) {
    if (db.settings?.ride?.maxKm === 250) db.settings.ride.maxKm = 300;   // the edges of Alexandria are in
    for (const z of db.settings?.deliveryZones || []) if (FAR.includes(z.area)) z.off = true;
    const says = { 'We deliver all over Egypt': 'We deliver to Cairo, Suez, Alexandria and the Delta', 'بنوصّل لكل مصر': 'بنوصّل للقاهرة والسويس وإسكندرية والدلتا' };
    const walk = o => { for (const k of Object.keys(o || {})) { const v = o[k]; if (typeof v === 'string') { for (const [a, b] of Object.entries(says)) if (v.includes(a)) o[k] = v.replace(a, b); } else if (v && typeof v === 'object') walk(v); } };
    walk(db.settings?.site); walk(db.settings?.pages);
    const pages = Array.isArray(db.settings?.pages) ? db.settings.pages : [], fresh = defaultPages(), of = (l, p, b) => l.find(x => x.id === p)?.blocks?.find(x => x.id === b);
    const d2 = of(pages, 'delivery', 'd2'), n2 = of(fresh, 'delivery', 'd2');
    if (d2?.en === "We send your bouquet with Uber or inDrive. You pay the driver when it comes. The price depends on how far you are. Write your address here and see about how much it is.") { d2.en = n2.en; d2.ar = n2.ar; }
    const faq = pages.find(p => p.id === 'faq');
    if (faq && !faq.blocks.some(b => b.id === 'q8')) faq.blocks.splice(faq.blocks.findIndex(b => b.id === 'q4') + 1 || faq.blocks.length, 0, of(fresh, 'faq', 'q8'));
    db.meta.wording = 11; changed = true;
  }
  // More wide pictures, unless the shop has already chosen its own.
  if (db.meta.wording < 12) {
    const b = db.settings?.banner;
    if (Array.isArray(b) && b.every(x => /^\/images\/brand\/slide-(wedding|engagement|fatiha)\.webp$/.test(x.image))) db.settings.banner = JSON.parse(JSON.stringify(DEFAULT_BANNER));
    db.meta.wording = 12; changed = true;
  }
  if (!Array.isArray(db.users) || !db.users.length) { db.users = [{ ...FIRST_ADMIN }]; changed = true; }
  if (!db.sessions || typeof db.sessions !== 'object') { db.sessions = {}; changed = true; }
  if (!Array.isArray(db.media) || !db.media.length) { db.media = JSON.parse(JSON.stringify(media)); changed = true; }
  if (!Array.isArray(db.settings.banner) || !db.settings.banner.length || ['A bouquet that stays as it was on the day', 'Tell the mirror about your day', 'Show us the dress. We find the bouquet.', 'Show us your dress. We find your bouquet.'].includes(db.settings.banner[0]?.title)) { db.settings.banner = JSON.parse(JSON.stringify(DEFAULT_BANNER)); changed = true; }
    for (const u of db.users) if (!ROLES[u.role]) { u.role = 'staff'; changed = true; }
  if (!Array.isArray(db.settings.categories)) { db.settings.categories = DEFAULT_CATEGORIES.map(c => ({ ...c })); changed = true; }
  if (!Array.isArray(db.settings.home)) { db.settings.home = DEFAULT_HOME.map(x => ({ ...x })); changed = true; }
  if (!db.settings.bannerSeconds) { db.settings.bannerSeconds = 6; changed = true; }
  if (db.settings.logo === undefined) { db.settings.logo = ''; changed = true; }
  if (!Array.isArray(db.settings.deliveryZones)) { db.settings.deliveryZones = DEFAULT_ZONES.map(z => ({ ...z })); changed = true; }
  if (!Array.isArray(db.settings.promos)) { db.settings.promos = []; changed = true; }
  if (!Array.isArray(db.settings.feedExclude)) { db.settings.feedExclude = []; changed = true; }
  if (!db.settings.ride) { db.settings.ride = JSON.parse(JSON.stringify(DEFAULT_RIDE)); changed = true; }
  if (!db.settings.booking) { db.settings.booking = { ...DEFAULT_BOOKING, blocked: [] }; changed = true; }
  if (db.products.some(p => typeof p.rank !== 'number')) { db.products.forEach((p, i) => { if (typeof p.rank !== 'number') p.rank = i + 1; }); changed = true; }
  if (!Array.isArray(db.settings.colors)) { db.settings.colors = []; changed = true; }
  if (!Array.isArray(db.settings.sizes)) { db.settings.sizes = []; changed = true; }
  // Editable header, footer and content pages.
  if (db.settings && !db.settings.site) { db.settings.site = defaultSite(db.settings.categories || []); changed = true; }
  if (db.settings && !Array.isArray(db.settings.pages)) { db.settings.pages = defaultPages(); changed = true; }
  if (assignBarcodes(db)) changed = true;
  return changed;
}

// Starts with no transactions: the catalogue, its colours, size and
// opening stock stay; orders, customers, suppliers and movements are empty.
export function clearToEmpty(db) {
  Object.assign(db, { orders: [], customers: [], movements: [], returns: [], purchaseOrders: [], suppliers: [], audit: [], subscribers: [] });
  db.meta = { ...db.meta, version: 5, sample: false, clearedAt: new Date().toISOString() };
}

export function createDb(catalog, media = []) {
  catalog = JSON.parse(JSON.stringify(catalog));
  const db = {
    meta: { version: 5, createdAt: new Date().toISOString(), sample: false },
    products: catalog.products.map((p, i) => ({ ...p, rank: i + 1, images: [...new Set(p.colors.flatMap(c => c.images))] })),
    variants: catalog.variants,
    stock: catalog.stock,
    orders: [], customers: [], movements: [], returns: [], purchaseOrders: [], suppliers: [], audit: [], subscribers: [],
    settings: {
      brand: 'Rana Gaber',
      currency: 'EGP',
      lowStock: 2,
      exchangeDays: 14,
      boutique: { mall: '', city: 'Suez, Egypt', hours: '', phone: '01110355674', whatsapp: '01094789280' },
      payments: { cod: false, card: { provider: 'Paymob', mode: 'test', connected: false }, instapay: true },
      colors: [{ code: 'STD', name: 'As pictured', nameAr: 'زي الصورة', hex: '#ffffff' }],
      sizes: ['OS'],
    },
  };
  migrate(db, media);
  return db;
}
