// Runs only for bouquet pages and for addresses that have no file (see _routes.json).
// A bouquet, page or section added in the system after the last build gets its own title and tags; a wrong address answers 404.
import { onRequest as api } from './api/[[path]].js';
import { exists, seoFor, splitUrl } from '../src/lib/seo.js';
import { head } from '../src/lib/head.js';

export async function onRequest(ctx) {
  const { request, env } = ctx, url = new URL(request.url);
  const file = await env.ASSETS.fetch(request);
  if (file.status !== 404 || !['GET', 'HEAD'].includes(request.method) || /\.[a-z0-9]{2,5}$/i.test(url.pathname)) return file;
  try {
    const got = await api({ request: new Request(new URL('/api/catalog', url)), env, waitUntil: p => ctx.waitUntil(p) });
    const data = got.ok && await got.json(), at = decodeURIComponent(url.pathname);
    if (!data || !exists(at, data)) return file;
    const lang = splitUrl(at).lang, headers = new Headers(file.headers);
    headers.delete('content-length'); headers.delete('etag');
    const html = (await file.text()).replace(/<html[^>]*>/, `<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">`)
      .replace(/<title>[\s\S]*?<\/title>\s*<meta name="robots" content="noindex">/, () => head(seoFor(at, data)));
    return new Response(html, { status: 200, headers });
  } catch (e) { console.error(e); return file.bodyUsed ? env.ASSETS.fetch(request) : file; }
}
