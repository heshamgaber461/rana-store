// Production server: the website (pre-rendered pages from dist/), the API,
// uploaded files and a daily backup of the data, in one Node process.
//
//   npm run build      once, and after every code change
//   npm run serve      starts it (PORT defaults to 3000)
//
// On Namecheap cPanel "Setup Node.js App", set the startup file to
// server/index.js; the host sets PORT.
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import zlib from 'node:zlib';
import { mkdir, writeFile, copyFile, readdir, unlink } from 'node:fs/promises';
import { getDb, resetDb, save } from './db.js';
import { exists } from '../src/lib/seo.js';
import { mountRoutes } from './routes.js';
import { openNode } from './mail-node.js';
import { oldSiteRedirect } from './redirects.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const dataFile = path.join(root, 'server', 'data', 'rana-gaber.json');
const backups = path.join(root, 'server', 'data', 'backups');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('dist/ is missing. Run "npm run build" first.');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);

// Security headers: the page may only load its own scripts, styles, fonts and
// pictures, cannot be framed by another site, and is always on HTTPS.
const CSP = [
  "default-src 'self'",
  // ad and analytics tags (Meta, TikTok, Google), loaded only when an ID is saved in Settings
  "script-src 'self' https://connect.facebook.net https://analytics.tiktok.com https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://www.facebook.com https://analytics.tiktok.com https://www.google-analytics.com https://www.googletagmanager.com",
  "font-src 'self'",
  "connect-src 'self' https://www.facebook.com https://connect.facebook.net https://analytics.tiktok.com https://*.tiktokw.us https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
  "frame-src https://www.facebook.com", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'",
  "object-src 'none'",
].join('; ');
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.set('X-Frame-Options', 'DENY');
  res.set('Content-Security-Policy', req.secure ? `${CSP}; upgrade-insecure-requests` : CSP);
  res.set('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self), payment=(), usb=()');
  res.set('Cross-Origin-Opener-Policy', 'same-origin');
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  if (req.path.startsWith('/api/')) { res.set('Cache-Control', 'no-store'); res.set('X-Robots-Tag', 'noindex'); }
  next();
});

// Compressed answers: API data on the fly, files from their ready .br / .gz copies.
const enc = req => { const a = req.get('accept-encoding') || ''; return /\bbr\b/.test(a) ? 'br' : /\bgzip\b/.test(a) ? 'gzip' : ''; };
app.use('/api', (req, res, next) => {
  const e = enc(req);
  if (!e) return next();
  const json = res.json.bind(res);
  res.json = body => {
    const buf = Buffer.from(JSON.stringify(body));
    if (buf.length < 1400) return json(body);
    const out = e === 'br' ? zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }) : zlib.gzipSync(buf, { level: 6 });
    res.set('Content-Encoding', e); res.set('Vary', 'Accept-Encoding'); res.type('application/json');
    return res.send(out);
  };
  next();
});
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
function sendFile(req, res, file, cache) {
  const e = enc(req); const ext = path.extname(file);
  const packedFile = e && TYPES[ext] && `${file}.${e === 'br' ? 'br' : 'gz'}`;
  if (cache) res.set('Cache-Control', cache);
  if (packedFile && existsSync(packedFile)) {
    res.set('Content-Encoding', e); res.set('Vary', 'Accept-Encoding'); res.type(TYPES[ext]);
    return res.sendFile(packedFile);
  }
  return res.sendFile(file);
}
app.use((req, res, next) => {
  if (req.method !== 'GET' || !/\.(js|css|xml|txt|json|svg)$/.test(req.path)) return next();
  const file = path.join(dist, decodeURIComponent(req.path));
  if (!file.startsWith(dist) || !existsSync(file)) return next();
  sendFile(req, res, file, req.path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=600');
});

// Old rana-store.pages.dev addresses move to their new pages (301).
app.use((req, res, next) => {
  const to = oldSiteRedirect(req.path);
  if (to) return res.redirect(301, to);
  next();
});

// Uploaded files go to dist/ (served now) and public/ (kept for the next build).
const saveAsset = async (rel, base64) => {
  const buf = Buffer.from(base64, 'base64');
  for (const base of [dist, path.join(root, 'public')]) {
    const file = path.join(base, rel);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, buf);
  }
  return `/${rel}`;
};

// Small bodies for the shop, larger only for signed-in photo and logo uploads.
app.use('/api/admin', express.json({ limit: '4mb' }));
app.use('/api/mirror', express.json({ limit: '500kb' }));
app.use('/api', express.json({ limit: '64kb' }));
mountRoutes(app, { getDb, resetDb, save, saveAsset, assetExists: rel => existsSync(path.join(root, 'public', rel)), environment: 'server', openMail: openNode });
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// Long cache for hashed assets and photos, short for pages.
app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '365d' }));
app.use('/images', express.static(path.join(dist, 'images'), { maxAge: '30d' }));
app.use('/fonts', express.static(path.join(dist, 'fonts'), { immutable: true, maxAge: '365d' }));
app.use(express.static(dist, { index: false, redirect: false, maxAge: '10m' }));

// Pre-rendered page for the URL if there is one, otherwise the app shell.
app.get(/.*/, async (req, res) => {
  const clean = decodeURIComponent(req.path).replace(/\/+$/, '') || '/';
  const file = clean === '/' ? path.join(dist, 'index.html') : path.join(dist, `${clean.replace(/^\/|\/$/g, '')}.html`);
  if (clean === '/' && existsSync(file)) {
    // Meta and Google read the home page for domain verification codes saved in Settings > Tracking.
    const t = (await getDb()).settings.tracking || {};
    const tags = [t.metaVerify && `<meta name="facebook-domain-verification" content="${t.metaVerify}">`, t.googleVerify && `<meta name="google-site-verification" content="${t.googleVerify}">`].filter(Boolean).join('');
    if (tags) { const { readFile } = await import('node:fs/promises'); res.set('Cache-Control', 'no-cache'); return res.type('html').send((await readFile(file, 'utf8')).replace('</head>', `${tags}</head>`)); }
  }
  if (file.startsWith(dist) && existsSync(file)) return sendFile(req, res, file, 'no-cache');
  // Product pages added after the last build, checkout and order pages
  const s = await getDb();
  res.status(clean === '/admin' || exists(clean, { settings: s.settings, products: s.products }) ? 200 : 404);
  sendFile(req, res, path.join(dist, 'shell.html'), 'no-cache');
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

// Daily backup of the data file, keeping the last 30 days.
async function backup() {
  try {
    if (!existsSync(dataFile)) return;
    await mkdir(backups, { recursive: true });
    const day = new Date().toISOString().slice(0, 10);
    const target = path.join(backups, `rana-gaber-${day}.json`);
    if (!existsSync(target)) await copyFile(dataFile, target);
    const files = (await readdir(backups)).filter(f => f.startsWith('rana-gaber-')).sort();
    for (const f of files.slice(0, Math.max(0, files.length - 30))) await unlink(path.join(backups, f));
  } catch (e) { console.error('Backup failed', e.message); }
}
backup();
setInterval(backup, 6 * 60 * 60 * 1000);

await getDb();
app.listen(PORT, HOST, () => console.log(`Rana Gaber is running on port ${PORT}`));
