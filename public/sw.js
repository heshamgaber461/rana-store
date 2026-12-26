// Rana Gaber OS: keeps a copy of the system on the device so it opens and the
// till keeps selling without internet. Fresh data is always tried first.
const BUILD = '__BUILD__';
const SHELL = `pl-shell-${BUILD}`;     // the app itself (this version)
const MEDIA = 'pl-media';               // photos, fonts, icons
const DATA = 'pl-data';                 // last copy of what the screens showed

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    let list = ['/', '/os.webmanifest'];
    try { const r = await fetch('/precache.json', { cache: 'no-store' }); if (r.ok) list = list.concat((await r.json()).files); } catch { /* online only next time */ }
    // One by one, so a single missing file does not stop the rest.
    await Promise.all(list.map(u => cache.add(new Request(u, { cache: 'reload' })).catch(() => null)));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('pl-shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'signed-out') caches.delete(DATA);
});

// Notifications: new orders and the morning list, also while the system is closed.
self.addEventListener('push', event => {
  let m = {}; try { m = event.data.json(); } catch { /* empty */ }
  event.waitUntil(self.registration.showNotification(m.title || 'رانا جابر', { body: m.body || '', icon: '/icons/os-192.png', badge: '/icons/os-192.png', dir: 'rtl', lang: 'ar', tag: m.url, data: m.url || '/#/os/today' }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = new URL(event.notification.data || '/#/os/today', self.location.origin).href;
    for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) if (c.url.includes('#/os')) { await c.focus(); return c.navigate ? c.navigate(url).catch(() => null) : null; }
    return self.clients.openWindow(url);
  })());
});

const DATA_PATHS = /^\/api\/(catalog|auth\/me|admin\/(till|shift|quotes|credit|boxes|insights|prices|stock|customers|orders|summary|settings|locations|lists|invoices|accounting|money|purchasing|returns|reports|alerts|movements|products|bills|suppliers|materials|media|users|helper))/;

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Pages: the latest from the internet, or the saved copy when offline.
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(r => { if (r.ok) caches.open(SHELL).then(c => c.put('/', r.clone())); return r; })
      .catch(async () => (await caches.match('/', { ignoreSearch: true })) || Response.error()));
    return;
  }
  // Data the screens read: fresh when possible, otherwise the last copy.
  if (DATA_PATHS.test(url.pathname)) {
    event.respondWith(fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(DATA).then(c => c.put(req.url, copy)); } return r; })
      .catch(async () => {
        const hit = await caches.match(req.url, { cacheName: DATA });
        if (!hit) return new Response(JSON.stringify({ error: 'No internet connection, and this screen was not opened before.', offline: true }), { status: 503, headers: { 'content-type': 'application/json' } });
        const h = new Headers(hit.headers); h.set('x-pl-offline', '1');
        return new Response(await hit.blob(), { status: 200, headers: h });
      }));
    return;
  }
  if (url.pathname.startsWith('/api/')) return;
  // Built files never change name; photos, fonts and icons rarely change.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/wasm/')) {
    event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(SHELL).then(c => c.put(req, copy)); } return r; })));
    return;
  }
  if (/^\/(images|fonts|icons|u)\//.test(url.pathname)) {
    event.respondWith(caches.open(MEDIA).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
