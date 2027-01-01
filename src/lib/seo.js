// Addresses, titles and structured data for every storefront page. Shared by the browser
// and by scripts/prerender.mjs (static HTML per page for search engines).
import { CATEGORIES, TONES, STYLES } from './i18n.js';
import { fill, withPrices } from './content.js';

export const SITE = 'https://rana-store.pages.dev';
const NAME = { ar: 'رانا جابر، بتاعت الورد', en: 'Rana Gaber' };

// The shop speaks English only. Put 'ar' back in this list and the Arabic pages under /ar return.
export const LANGS = ['en'];
// English is the main language at "/", Arabic lives under "/ar".
export const withLang = (lang, path) => (lang === 'ar' && LANGS.includes('ar') ? (path === '/' ? '/ar' : `/ar${path}`) : path);
export const productPath = slug => `/products/${slug}`;
export function splitUrl(url) {
  const [p, qs = ''] = url.split('?');
  let path = p || '/', lang = 'en';
  if (path === '/ar' || path.startsWith('/ar/')) { lang = LANGS.includes('ar') ? 'ar' : 'en'; path = path.slice(3) || '/'; }
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  return { lang, path, query: Object.fromEntries(new URLSearchParams(qs)) };
}
export function resolve(path, cats = CATEGORIES, pages = []) {
  const [a, b] = path.split('/').filter(Boolean);
  if (!a) return { page: 'home' };
  const own = (pages || []).find(x => x.path === path && x.visible !== false);
  if (own) return { page: 'content', id: own.id };
  if (a === 'bouquets' && !b) return { page: 'list', cat: '' };
  if (!b && cats.some(c => c.id === a && c.visible !== false)) return { page: 'list', cat: a };
  if (a === 'products' && b) return { page: 'product', slug: b };
  if (a === 'mirror' && !b) return { page: 'mirror' };
  if (a === 'brides' && !b) return { page: 'brides' };
  if (a === 'checkout') return { page: 'checkout' };
  if (a === 'track') return { page: 'track' };
  if (a === 'order' && b) return { page: 'order', id: b };
  return { page: 'notfound' };
}
// Is there a page at this address?
export function exists(url, data) {
  const s = data?.settings || {}, r = resolve(splitUrl(url).path, s.categories, s.pages);
  return r.page === 'product' ? (data?.products || []).some(p => p.slug === r.slug) : r.page !== 'notfound';
}
export const cleanHref = (href = '/') => String(href).replace(/^#/, '') || '/';

const COPY = {
  home: { ar: ['بوكيه عروسة وخطوبة هاند ميد | رانا جابر، بتاعت الورد', 'بوكيهات هاند ميد للفرح والخطوبة وقراية الفاتحة وكتب الكتاب. احجزي أونلاين وادفعي بإنستاباي، وتوصيل للقاهرة والسويس وإسكندرية والدلتا.'], en: ['Handmade wedding and engagement bouquets in Egypt | Rana Gaber', 'Handmade bouquets for weddings, engagements, Fatiha and Katb Ketab. Book online, pay with InstaPay, get it in Cairo, Suez, Alexandria and the Delta.'] },
  all: { ar: ['بوكيهات ورد صناعي بالصور والأسعار', 'كل بوكيهات رانا جابر الهاند ميد للفرح والخطوبة وكتب الكتاب، بالصور والأسعار، من {min} لـ {max}.'], en: ['Artificial flower bouquets and prices', 'All Rana Gaber handmade bouquets for weddings, engagements and Katb Ketab, with photos and prices, from {min} to {max}.'] },
  wedding: { ar: ['بوكيه عروسة ومسكة فرح', 'بوكيه عروسة هاند ميد من ورد صناعي، أبيض وأوف وايت: توليب وكالا وبيوني وورد، بكريستال ولولي أو سادة.'], en: ['Wedding and bridal bouquets', 'Handmade white and off-white wedding bouquets: tulips, callas, peonies and roses, simple or with crystals and pearls.'] },
  engagement: { ar: ['بوكيه خطوبة', 'بوكيهات خطوبة هاند ميد بينك وخوخي وموف وأحمر ونحاسي، مسكة إيد.'], en: ['Engagement bouquets', 'Hand-tied engagement bouquets in pink, peach, purple, red and copper.'] },
  fatiha: { ar: ['بوكيه قراية الفاتحة', 'بوكيهات قراية فاتحة ملفوفة، أحمر وأبيض وبينك وموف وكحلي، من الصغير للجامبو.'], en: ['Fatiha bouquets', 'Wrapped Fatiha bouquets in red, white, pink, purple and navy, from small to extra large.'] },
  'katb-ketab': { ar: ['بوكيه كتب الكتاب', 'بوكيهات كتب كتاب مسكة إيد أبيض وأوف وايت، كريستال ولولي ودهبي.'], en: ['Katb Ketab bouquets', 'White and off-white Katb Ketab bouquets with crystals, pearls and gold.'] },
  brides: { ar: ['عرايسنا', 'صور حقيقية لعرايس مع بوكيهات رانا جابر الهاند ميد في الفرح والخطوبة وقراية الفاتحة وكتب الكتاب.'], en: ['Our brides', 'Real photos of brides and couples with handmade bouquets by Rana Gaber, for weddings, engagements, Fatiha and Katb Ketab.'] },
  mirror: { ar: ['لاقي بوكيهك على لون الفستان', 'قوليلنا فستانك عامل إزاي أو حطي صورة، وشوفي البوكيه في إيدك بالكاميرا.'], en: ['Find a bouquet for your dress', 'Tell us about your dress or add a photo, then see the bouquet in your hands with your camera.'] },
  track: { ar: ['أوردري فين؟', 'اعرفي أوردرك وصل لفين.'], en: ['Follow my order', 'See where your order is.'] },
};
export const intro = (cat, lang, booking) => fill(COPY[cat || 'all']?.[lang]?.[1] || '', booking, lang);
const abs = src => (src?.startsWith('http') ? src : SITE + encodeURI(src || ''));
const nm = (o, lang) => (lang === 'ar' ? o.nameAr || o.name : o.name);

export function seoFor(url, data = {}) {
  const { lang, path } = splitUrl(url), s = data.settings || {}, booking = withPrices(data.booking || s.booking || {}, data.products);
  const cats = s.categories || CATEGORIES, products = data.products || [], r = resolve(path, cats, s.pages);
  const id = `${SITE}/#store`, brand = NAME[lang];
  let title = brand, description = '', h1 = brand, list = [], robots = 'index, follow', image = abs(products[0]?.colors?.[0]?.images?.[0]);
  const ld = [], f = t => fill(t, booking, lang);
  const phone = s.boutique?.phone;
  if (r.page === 'home') {
    [title, description] = COPY.home[lang].map(f); h1 = title.split('|')[0].trim(); list = products.filter(p => p.collection === 'pick');
    ld.push({ '@type': ['Florist', 'OnlineStore'], '@id': id, image: image, logo: `${SITE}/icons/os-512.png`, priceRange: booking.min ? `EGP ${booking.min} - ${booking.max}` : undefined, paymentAccepted: 'InstaPay', ...(s.ride?.points ? { location: s.ride.points.map(x => ({ '@type': 'Place', name: `Rana Gaber, ${x.en}`, address: { '@type': 'PostalAddress', streetAddress: x[lang === 'ar' ? 'addressAr' : 'addressEn'], addressLocality: x[lang], addressCountry: 'EG' }, geo: { '@type': 'GeoCoordinates', latitude: x.lat, longitude: x.lng } })) } : {}), name: 'Rana Gaber', alternateName: 'رانا جابر بتاعت الورد', url: SITE, description, areaServed: 'EG', currenciesAccepted: 'EGP', ...(phone ? { telephone: `+2${phone}` } : {}), ...((s.pages || []).some(p => p.id === 'returns' && p.visible !== false) ? { hasMerchantReturnPolicy: { '@type': 'MerchantReturnPolicy', merchantReturnLink: `${SITE}${withLang(lang, '/help/returns')}` } } : {}), sameAs: (s.site?.footer?.social || []).map(x => x.url).filter(Boolean) }, { '@type': 'WebSite', url: SITE, name: 'Rana Gaber', inLanguage: ['ar', 'en'] });
  } else if (r.page === 'list') {
    const c = cats.find(x => x.id === r.cat), copy = COPY[r.cat || 'all']?.[lang];
    h1 = copy?.[0] || c?.[lang] || c?.en; title = `${h1} | ${brand}`; description = f(c?.desc?.[lang] || copy?.[1] || ''); list = products.filter(p => !r.cat || p.category === r.cat || p.also?.includes(r.cat)); image = abs(list[0]?.colors?.[0]?.images?.[0] || '');
    ld.push({ '@type': 'ItemList', itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + withLang(lang, productPath(p.slug)), name: nm(p, lang) })) });
  } else if (r.page === 'product') {
    const p = products.find(x => x.slug === r.slug);
    if (p) {
      const c = cats.find(x => x.id === p.category), st = STYLES.find(x => x.id === p.style), line = lang === 'ar' ? p.lineAr : p.line;
      h1 = nm(p, lang); title = `${h1} | ${lang === 'ar' ? `بوكيه ${c?.ar || ''}` : `${c?.en || ''} bouquet`} | ${brand}`; description = `${line}. ${st?.[lang] || ''}. ${lang === 'ar' ? `${p.price.toLocaleString('ar-EG')} ج.م. ورد صناعي هاند ميد، استلام من التجمع أو السويس أو توصيل.` : `EGP ${p.price.toLocaleString('en-US')}. Handmade artificial flowers. Pick it up in New Cairo or Suez, or get it delivered.`}`; image = abs(p.colors[0].images[0]);
      ld.push({ '@type': 'Product', name: h1, description: line, sku: p.sku, image: p.colors[0].images.map(abs), brand: { '@type': 'Brand', name: 'Rana Gaber' }, category: c?.[lang], color: (p.tones || []).map(t => TONES.find(x => x.id === t)?.[lang]).filter(Boolean).join(', '), offers: { '@type': 'Offer', url: SITE + withLang(lang, path), price: p.price, priceCurrency: 'EGP', availability: 'https://schema.org/MadeToOrder', itemCondition: 'https://schema.org/NewCondition', seller: { '@id': id } } },
        { '@type': 'BreadcrumbList', itemListElement: [[lang === 'ar' ? 'البوكيهات' : 'Bouquets', '/bouquets'], [c?.[lang], `/${p.category}`], [h1, path]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + withLang(lang, u) })) });
    } else robots = 'noindex';
  } else if (r.page === 'content') {
    const g = s.pages.find(x => x.id === r.id); h1 = g.title[lang] || g.title.en; title = g.seo?.[lang]?.title || `${h1} | ${brand}`;
    const first = g.blocks.find(b => b.type === 'text' || b.type === 'question'); description = f(g.seo?.[lang]?.description || (first ? (lang === 'ar' ? first.arText || first.ar : first.enText || first.en) : '')).slice(0, 180);
    if (g.guide) ld.push({ '@type': 'BreadcrumbList', itemListElement: [[brand, '/'], [h1, path]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + withLang(lang, u) })) });
    const qs = g.blocks.filter(b => b.type === 'question'); if (qs.length) ld.push({ '@type': 'FAQPage', mainEntity: qs.map(b => ({ '@type': 'Question', name: b[lang] || b.en, acceptedAnswer: { '@type': 'Answer', text: f(lang === 'ar' ? b.arText || b.enText : b.enText) } })) });
  } else if (['track', 'mirror', 'brides'].includes(r.page)) { if (r.page === 'brides') image = `${SITE}/images/brides/b01.webp`; h1 = COPY[r.page][lang][0]; title = `${h1} | ${brand}`; description = COPY[r.page][lang][1]; } else { robots = 'noindex, nofollow'; title = brand; }
  const ok = !robots.startsWith('noindex');
  return { page: r.page, path, lang, title, description, h1, list, robots, image, canonical: ok ? SITE + withLang(lang, path) : '', alternates: ok && LANGS.length > 1 ? { ar: SITE + withLang('ar', path), en: SITE + withLang('en', path), 'x-default': SITE + path } : null, jsonld: ld.length ? { '@context': 'https://schema.org', '@graph': ld } : null };
}
export function sitemapPaths(products = [], cats = CATEGORIES, pages = []) {
  return ['/', '/mirror', '/brides', '/bouquets', ...cats.filter(c => c.visible !== false).map(c => `/${c.id}`), ...products.map(p => productPath(p.slug)), ...(pages || []).filter(p => p.visible !== false).map(p => p.path), '/track'];
}
