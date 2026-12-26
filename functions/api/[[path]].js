// All /api/* calls on the live site: the same routes as the local version.
// Data lives in Cloudflare D1 (binding DB). Before D1 is connected it falls
// back to the earlier Firebase storage; on D1's first run that data is copied over.
import { createApp } from '../../server/cf/mini-app.js';
import { mountRoutes } from '../../server/routes.js';
import { DATA_SHAPE } from '../../server/model.js';
import { firebase, requestStore, fileKey, Conflict as FbConflict } from '../../server/cf/store.js';
import { openCloudflare } from '../../server/cf/mail-socket.js';
import { d1Store, files, ensureSchema, Conflict as D1Conflict } from '../../server/cf/d1.js';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

// Which extra lists each kind of request needs, learned as requests come in.
const BUSY = ['orders', 'customers', 'movements', 'audit'];
const learned = new Map();
const routeKey = (method, path) => method + ' ' + path.split('/').map(s => (/\d/.test(s) ? ':' : s)).join('/');
function startingSet(method, path) {
  const k = routeKey(method, path);
  if (learned.has(k)) return learned.get(k);
  const s = new Set();
  if (method !== 'GET' && (path.startsWith('/api/admin/') || path.startsWith('/api/orders') || path.startsWith('/api/payments/'))) BUSY.forEach(n => s.add(n));
  if (path.startsWith('/api/orders') || path.startsWith('/api/payments/')) BUSY.forEach(n => s.add(n));
  return s;
}

async function oldData(env) {
  if (!env.FIREBASE_SECRET) return null;
  try {
    const fb = firebase(env);
    const got = await fb.read('db');
    const data = typeof got.value === 'string' ? JSON.parse(got.value) : null;
    // Uploaded files move too.
    try {
      const f = await fb.read('files');
      for (const [k, v] of Object.entries(f.value || {})) if (v?.data) await files.put(env.DB, k, v.type, v.data);
    } catch {}
    return data;
  } catch (e) { console.error('Could not read the earlier data', e); return null; }
}

// The shop catalogue is the same for every visitor until something is saved,
// so it is built once per data version and served from memory or Cloudflare's cache.
const CACHEABLE = new Set(['/api/catalog']);
let memo = { key: '', body: null, type: '' };
async function cachedCatalog(request, env, ctx, build) {
  await ensureSchema(env.DB);
  const v = (await env.DB.prepare('SELECT v FROM ver WHERE id = 1').first())?.v ?? 0;
  const url = new URL(request.url); url.searchParams.set('__v', `${DATA_SHAPE}.${v}`);   // a new version of the data's shape is a new copy too
  const key = url.toString();
  if (memo.key === key) return new Response(memo.body, { headers: { 'content-type': memo.type, 'cache-control': 'no-store', 'x-pl-cache': 'memory' } });
  const edge = globalThis.caches?.default;
  if (edge) { try { const hit = await edge.match(key); if (hit) { const body = await hit.text(); memo = { key, body, type: hit.headers.get('content-type') }; return new Response(body, { headers: { 'content-type': memo.type, 'cache-control': 'no-store', 'x-pl-cache': 'edge' } }); } } catch {} }
  const res = await build();
  if (res.status !== 200) return res;
  const body = await res.text(), type = res.headers.get('content-type') || 'application/json; charset=utf-8';
  memo = { key, body, type };
  if (edge) { try { ctx.waitUntil(edge.put(key, new Response(body, { headers: { 'content-type': type, 'cache-control': 'public, max-age=86400' } }))); } catch {} }
  return new Response(body, { headers: { 'content-type': type, 'cache-control': 'no-store', 'x-pl-cache': 'miss' } });
}

// The morning summary goes out with the first visit after 9; asked at most every 10 minutes.
let knocked = 0;
function morning(ctx) {
  const h = (new Date().getUTCHours() + 2) % 24;
  if (!ctx.env.DB || h < 8 || Date.now() - knocked < 600000) return;
  knocked = Date.now();
  try { ctx.waitUntil(handle(new Request(new URL('/api/helper/morning', ctx.request.url), { method: 'POST' }), ctx.env).catch(() => null)); } catch { /* next time */ }
}
export async function onRequest(ctx) {
  const { request, env } = ctx;
  morning(ctx);
  if (env.DB && request.method === 'GET' && CACHEABLE.has(new URL(request.url).pathname)) {
    try { return await cachedCatalog(request, env, ctx, () => handle(request, env)); } catch (e) { console.error(e); }
  }
  return handle(request, env);
}

async function handle(request, env) {
  const useD1 = !!env.DB;
  let fb;
  if (!useD1) { try { fb = firebase(env); } catch (e) { return json({ error: 'The shop is being set up. Please try again in a few minutes.', detail: e.message }, 503); } }
  const body = ['GET', 'HEAD'].includes(request.method) ? null : await request.arrayBuffer();
  const path = new URL(request.url).pathname;
  const key = routeKey(request.method, path);
  const want = new Set(startingSet(request.method, path));

  for (let attempt = 0, conflicts = 0; attempt < 14; attempt++) {
    const store = useD1 ? d1Store(env.DB, { preload: [...want], importOld: () => oldData(env) }) : requestStore(fb);
    const saveAsset = async (rel, base64) => {
      const type = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml' }[rel.split('.').pop()] || 'application/octet-stream';
      if (useD1) await files.put(env.DB, fileKey(rel), type, base64);
      else await fb.write(`files/${fileKey(rel)}`, { type, data: base64 });
      return `/u/${rel}`;
    };
    // Emails go out once, after the data is saved, however many times the request had to run.
    const later = [];
    const app = createApp();
    mountRoutes(app, {
      getDb: () => store.getDb(), resetDb: () => store.resetDb(), save: () => store.save(), saveAsset,
      assetExists: () => false, environment: 'cloudflare', openMail: openCloudflare, ai: env.AI, after: fn => { later.push(fn); },
    });
    const req = new Request(request.url, { method: request.method, headers: request.headers, body });
    const res = await app.handle(req);
    // Let short follow-up work (alerts, ad events) colour before saving.
    await new Promise(r => setTimeout(r, 0));
    if (store.needed?.size) {
      // This request touched a list that was not loaded: run it again with it, and remember for next time.
      store.needed.forEach(n => want.add(n));
      learned.set(key, new Set(want));
      continue;
    }
    try {
      await store.flush();
    } catch (e) {
      if ((e instanceof D1Conflict || e instanceof FbConflict) && conflicts++ < 8) {
        // Someone saved the same records a moment ago: wait a little and run again with their change.
        await new Promise(r => setTimeout(r, 20 + Math.random() * 60 * conflicts));
        continue;
      }
      console.error(e);
      return json({ error: 'Could not save. Please try again.', detail: String(e.message || e).slice(0, 200) }, 503);
    }
    try { for (const fn of later) await fn(); }
    catch (e) { console.error('mail', e?.message); return json({ error: e.publicMessage || 'The email could not be sent. Please try again.' }, 502); }
    res.headers.set('cache-control', res.headers.get('cache-control') || 'no-store');
    res.headers.set('x-robots-tag', 'noindex');
    return res;
  }
  return json({ error: 'The shop is busy. Please try again.' }, 503);
}
