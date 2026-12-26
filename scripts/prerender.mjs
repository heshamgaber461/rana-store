// Writes one static HTML file per storefront URL, in English and Arabic, so
// search engines and AI crawlers get the title, description, canonical,
// hreflang, structured data and the page's main text without running
// JavaScript. Also writes sitemap.xml and robots.txt.
//
//   npm run build        (vite build, then this script)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seoFor, sitemapPaths, withLang, productPath, SITE } from '../src/lib/seo.js';
import { fill, withPrices } from '../src/lib/content.js';
import { createDb, migrate } from '../server/model.js';
import { publicCatalog } from '../server/public.js';
import { render } from '../.ssr/entry-server.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function loadData() {
  const file = path.join(root, 'server', 'data', 'rana-gaber.json');
  const media = JSON.parse(await readFile(path.join(root, 'server', 'seed', 'media.json'), 'utf8'));
  let db;
  if (existsSync(file)) db = JSON.parse(await readFile(file, 'utf8'));
  else db = createDb(JSON.parse(await readFile(path.join(root, 'server', 'seed', 'catalog.json'), 'utf8')), media);
  migrate(db, media);
  return publicCatalog(db, { ...db.settings.booking, closed: [] });
}
function head(m) {
  const tags = [
    `<title>${esc(m.title)}</title>`,
    m.description && `<meta name="description" content="${esc(m.description)}">`,
    `<meta name="robots" content="${m.robots}">`,
    m.canonical && `<link rel="canonical" href="${m.canonical}">`,
    ...(m.alternates ? Object.entries(m.alternates).map(([hl, href]) => `<link rel="alternate" hreflang="${hl}" href="${href}">`) : []),
    `<meta property="og:title" content="${esc(m.title)}">`,
    m.description && `<meta property="og:description" content="${esc(m.description)}">`,
    `<meta property="og:type" content="${m.page === 'product' ? 'product' : 'website'}">`,
    `<meta property="og:image" content="${esc(m.image)}">`,
    `<meta property="og:locale" content="${m.lang === 'ar' ? 'ar_EG' : 'en_EG'}">`,
    m.canonical && `<meta property="og:url" content="${m.canonical}">`,
    m.jsonld && `<script type="application/ld+json" data-seo="1">${JSON.stringify(m.jsonld).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean);
  return tags.join('\n    ');
}

const data = await loadData(); const priced = withPrices(data.booking, data.products);
const inline = `<script type="application/json" id="cat">${JSON.stringify({ ...data, built: Date.now() }).replace(/</g, '\\u003c')}</script>`;
const template = await readFile(path.join(dist, 'index.html'), 'utf8');
const paths = sitemapPaths(data.products, data.settings.categories, data.settings.pages);
// The first slide starts loading before the styles and the script.
const first = b => /^\/images\/brand\/slide-/.test(b.image) ? `<link rel="preload" as="image" href="${b.image.replace('.webp', '.m.webp')}" media="(max-width: 700px)" fetchpriority="high"><link rel="preload" as="image" imagesrcset="${b.image.replace('.webp', '.w1080.webp')} 1080w, ${b.image} 1800w" imagesizes="100vw" media="(min-width: 700.1px)" fetchpriority="high">` : '';
// The plain page behind the booking, the order and the system.
await writeFile(path.join(dist, 'shell.html'), template.replace(/<title>[\s\S]*?<\/title>/, '<title>Rana Gaber</title>\n    <meta name="robots" content="noindex">').replace('</body>', () => `${inline}</body>`));
let n = 0;
for (const lang of ['ar', 'en']) {
  for (const p of paths) {
    const url = withLang(lang, p);
    const m = seoFor(url, data);
    const html = template
      .replace(/<html[^>]*>/, `<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">`)
      .replace(/<title>[\s\S]*?<\/title>/, head(m))
      .replace('</head>', m.page === 'home' && data.settings.banner[0] ? `  ${first(data.settings.banner[0])}\n  </head>` : '</head>')
      .replace('<div id="root"></div>', () => `<div id="root">${render(url, data)}</div>${inline}`);
    const out = url === '/' ? path.join(dist, 'index.html') : path.join(dist, `${url.slice(1)}.html`);
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, html);
    n++;
  }
}

const today = new Date().toISOString().slice(0, 10);
const urls = paths.flatMap(p => ['ar', 'en'].map(l => `  <url>
    <loc>${SITE}${withLang(l, p)}</loc>
    <xhtml:link rel="alternate" hreflang="ar" href="${SITE}${withLang('ar', p)}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE}${withLang('en', p)}"/>
    <lastmod>${today}</lastmod>${(data.products.find(x => productPath(x.slug) === p)?.colors[0].images || []).map(i => `\n    <image:image><image:loc>${SITE}${encodeURI(i)}</image:loc></image:image>`).join('')}
  </url>`)).join('\n');
await writeFile(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls}
</urlset>
`);
await writeFile(path.join(dist, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /checkout
Disallow: /order/
Disallow: /api/

Sitemap: ${SITE}/sitemap.xml
`);
// A short plain summary some AI tools read. Google does not use it.
const pts = data.settings.ride?.points || [], line = p => `- [${p.name}](${SITE}${productPath(p.slug)}): ${p.line}. EGP ${p.price}`;
await writeFile(path.join(dist, 'llms.txt'), `# Rana Gaber (رانا جابر، بتاعت الورد)

> Handmade artificial-flower bouquets for weddings, engagements, Fatiha and Katb Ketab in Egypt. Made to order. Prices from EGP ${priced.min} to EGP ${priced.max}.

- Phone and WhatsApp: ${data.settings.boutique?.phone}
- Payment: ${fill('{pay}', data.booking, 'en')}, with InstaPay, when booking
- Book at least ${data.booking.leadDays} days before the day
- Delivery: Uber or inDrive, the client pays the driver
${pts.map(x => `- Pickup: ${x.addressEn}, ${x.en}`).join('\n')}

## Pages
${data.settings.pages.filter(x => x.visible !== false).map(x => `- [${x.title.en}](${SITE}${x.path})`).join('\n')}

## Bouquets
${data.products.map(line).join('\n')}
`);
console.log(`Prerendered ${n} pages, sitemap with ${paths.length} URLs.`);

// Ready-compressed copies of every text file, so the server sends small files fast.
import { readdir, stat } from 'node:fs/promises';
import zlib from 'node:zlib';
async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'images' && e.name !== 'fonts') yield* walk(p); } else yield p;
  }
}
let packed = 0;
for await (const f of walk(dist)) {
  if (!/\.(html|js|css|xml|txt|json|svg)$/.test(f)) continue;
  const buf = await readFile(f);
  if (buf.length < 1024) continue;
  await writeFile(`${f}.br`, zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buf.length } }));
  await writeFile(`${f}.gz`, zlib.gzipSync(buf, { level: 9 }));
  packed++;
}
console.log(`Compressed ${packed} files.`);
void stat;
