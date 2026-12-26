// A small Express-style router for Cloudflare Pages Functions, so server/routes.js
// runs unchanged on the live site. It supports the parts routes.js uses:
// app.use / get / post / put / patch / delete, :params, req.get / body / query /
// params / path / ip, and res.status / set / type / json / send / redirect.

const toRegex = path => new RegExp('^' + path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\:/g, ':').replace(/:([A-Za-z_]\w*)/g, (_m, n) => `(?<${n}>[^/]+)`) + '/?$');

export function createApp() {
  const layers = [];
  const add = (method, path, fns) => {
    if (typeof path === 'function') { fns = [path, ...fns]; path = '/'; }
    const paths = Array.isArray(path) ? path : [path];
    for (const p of paths) for (const fn of fns) layers.push(method === 'USE' ? { use: true, prefix: p.replace(/\/$/, ''), fn } : { method, re: toRegex(p), fn });
  };
  const app = {
    use: (path, ...fns) => add('USE', path, fns),
    get: (path, ...fns) => add('GET', path, fns),
    post: (path, ...fns) => add('POST', path, fns),
    put: (path, ...fns) => add('PUT', path, fns),
    patch: (path, ...fns) => add('PATCH', path, fns),
    delete: (path, ...fns) => add('DELETE', path, fns),
  };

  app.handle = async (request, extra = {}) => {
    const url = new URL(request.url);
    const headers = request.headers;
    let body = {};
    if (!['GET', 'HEAD'].includes(request.method)) {
      const text = await request.text();
      if (text.length > 4.5e6) return Response.json({ error: 'The request is too large.' }, { status: 413 });
      const type = headers.get('content-type') || '';
      if (text && /json/.test(type)) { try { body = JSON.parse(text); } catch { return Response.json({ error: 'Bad request' }, { status: 400 }); } }
      else if (text && /x-www-form-urlencoded/.test(type)) body = Object.fromEntries(new URLSearchParams(text));
    }
    const query = {};
    for (const [k, v] of url.searchParams) query[k] = k in query ? [].concat(query[k], v) : v;
    const fullPath = decodeURIComponent(url.pathname);

    return new Promise(resolve => {
      const out = { status: 200, headers: new Headers(), done: false };
      const colour = (payload, type) => {
        if (out.done) return res;
        out.done = true;
        if (type && !out.headers.has('content-type')) out.headers.set('content-type', type);
        resolve(new Response(payload, { status: out.status, headers: out.headers }));
        return res;
      };
      const req = {
        method: request.method, path: fullPath, originalUrl: url.pathname + url.search, url: url.pathname + url.search,
        query, params: {}, body, protocol: url.protocol.replace(':', ''), hostname: url.hostname,
        ip: headers.get('cf-connecting-ip') || headers.get('x-forwarded-for') || 'unknown',
        get: name => headers.get(name) ?? undefined, header: name => headers.get(name) ?? undefined,
        ...extra,
      };
      const res = {
        status(n) { out.status = n; return res; },
        set(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) out.headers.set(a, b); else out.headers.set(k, String(v)); return res; },
        header(k, v) { return res.set(k, v); },
        get: k => out.headers.get(k),
        type(t) { out.headers.set('content-type', t.includes('/') ? t : ({ html: 'text/html; charset=utf-8', json: 'application/json', csv: 'text/csv; charset=utf-8', txt: 'text/plain; charset=utf-8' }[t] || t)); return res; },
        json: obj => colour(JSON.stringify(obj ?? null), 'application/json; charset=utf-8'),
        send: b => (typeof b === 'object' && b !== null && !(b instanceof Uint8Array) && !(b instanceof ArrayBuffer) ? res.json(b) : colour(b ?? '', 'text/html; charset=utf-8')),
        end: b => colour(b ?? null),
        sendStatus: n => { out.status = n; return colour(String(n), 'text/plain'); },
        redirect(a, b) { const [code, to] = typeof a === 'number' ? [a, b] : [302, a]; out.status = code; out.headers.set('location', to); return colour(null); },
        get headersSent() { return out.done; },
      };

      let i = 0;
      const next = err => {
        if (out.done) return;
        if (err) { console.error(err); out.status = 500; return res.json({ error: 'Something went wrong on the server.' }); }
        while (i < layers.length) {
          const l = layers[i++];
          if (l.use) {
            if (!(fullPath === l.prefix || fullPath.startsWith(l.prefix + '/') || l.prefix === '')) continue;
            req.path = fullPath.slice(l.prefix.length) || '/';
            return run(l.fn);
          }
          if (l.method !== req.method && !(l.method === 'GET' && req.method === 'HEAD')) continue;
          const m = fullPath.match(l.re);
          if (!m) continue;
          req.path = fullPath;
          req.params = { ...(m.groups || {}) };
          return run(l.fn);
        }
        out.status = 404; res.json({ error: 'Not found' });
      };
      const run = fn => {
        try {
          const r = fn(req, res, e => { req.path = fullPath; next(e); });
          if (r && typeof r.catch === 'function') r.catch(next);
        } catch (e) { next(e); }
      };
      next();
    });
  };
  return app;
}
