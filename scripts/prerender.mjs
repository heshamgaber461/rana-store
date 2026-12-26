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
import { fill } from '../src/lib/content.js';
import { createDb, migrate } from '../server/model.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function loadData() {
  const file = path.join(root, 'server', 'data', 'rana-gaber.json');
  const media = JSON.parse(await readFile(path.join(root, 'server', 'seed', 'media.json'), 'utf8'));
  let db;
  if (existsSync(file)) { db = JSON.parse(await readFile(file, 'utf8')); migrate(db, media); }
  else db = createDb(JSON.parse(await readFile(path.join(root, 'server', 'seed', 'catalog.json'), 'utf8')), media);
  const available = () => 999;
  const products = db.products
    .filter(p => p.status === 'active' && p.colors.length && db.variants.some(v => v.productSku === p.sku))
    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999))
    .map(p => ({ ...p, variants: db.variants.filter(v => v.productSku === p.sku).map(v => ({ ...v, available: available(v.sku) })) }));
  return { products, settings: db.settings, booking: { ...db.settings.booking, closed: [] } };
}

function body(m, data, lang) {
  const cats = (data.settings.categories || []).filter(c => c.visible !== false);
  const nav = cats.map(c => `<a href="${withLang(lang, `/${c.id}`)}">${esc(c[lang])}</a>`).join(' · ');
  const items = (m.list || []).slice(0, 60).map(p => `<li><a href="${withLang(lang, productPath(p.slug))}">${esc(lang === 'ar' ? p.nameAr : p.name)}</a> – ${esc(lang === 'ar' ? p.lineAr : p.line)} – ${lang === 'ar' ? `${p.price.toLocaleString('ar-EG')} ج.م` : `EGP ${p.price.toLocaleString('en-US')}`}</li>`).join('');
  const pg = m.page === 'content' && (data.settings.pages || []).find(x => x.path === m.path);
  const tx = b => fill(lang === 'ar' ? b.ar || b.en : b.en, data.booking, lang);
  const more = pg ? pg.blocks.map(b => b.type === 'heading' || b.type === 'question' ? `<h2>${esc(tx(b))}</h2>${b.type === 'question' ? `<p>${esc(fill(lang === 'ar' ? b.arText || b.enText : b.enText, data.booking, lang))}</p>` : ''}` : b.type === 'text' ? `<p>${esc(tx(b))}</p>` : '').join('') : '';
  const help = (data.settings.pages || []).filter(p => p.visible !== false).map(p => `<a href="${withLang(lang, p.path)}">${esc(p.title[lang])}</a>`).join(' · ');
  return `<div class="pre" style="max-width:1100px;margin:auto;padding:24px;font-family:Alexandria,sans-serif;opacity:0"><header><a href="${withLang(lang, '/')}">${lang === 'ar' ? 'رانا جابر' : 'Rana Gaber'}</a> <nav>${nav}</nav></header><main><h1>${esc(m.h1 || m.title)}</h1>${m.description ? `<p>${esc(m.description)}</p>` : ''}${items ? `<ul>${items}</ul>` : ''}${more}</main><footer>${help}</footer></div>`;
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

const data = await loadData();
const template = await readFile(path.join(dist, 'index.html'), 'utf8');
const paths = sitemapPaths(data.products, data.settings.categories, data.settings.pages);
let n = 0;
for (const lang of ['ar', 'en']) {
  for (const p of paths) {
    const url = withLang(lang, p);
    const m = seoFor(url, data);
    const html = template
      .replace(/<html[^>]*>/, `<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">`)
      .replace(/<title>[\s\S]*?<\/title>/, head(m))
      .replace('<div id="root"></div>', `<div id="root">${body(m, data, lang)}</div>`);
    const out = url === '/' ? path.join(dist, 'index.html') : path.join(dist, url.slice(1), 'index.html');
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
    <lastmod>${today}</lastmod>
  </url>`)).join('\n');
await writeFile(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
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
