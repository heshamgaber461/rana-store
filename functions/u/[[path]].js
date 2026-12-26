// Files uploaded from Rana Gaber OS (the shop logo): kept in D1, or in Firebase before D1 is connected.
import { firebase, fileKey } from '../../server/cf/store.js';
import { files, ensureSchema } from '../../server/cf/d1.js';

const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export async function onRequestGet({ params, env }) {
  const rel = [].concat(params.path || []).join('/');
  try {
    let value = null;
    if (env.DB) { await ensureSchema(env.DB); value = await files.get(env.DB, fileKey(rel)); }
    if (!value && env.FIREBASE_SECRET) value = (await firebase(env).read(`files/${fileKey(rel)}`)).value;
    if (!value?.data) return new Response('Not found', { status: 404 });
    return new Response(b64(value.data), { headers: { 'content-type': value.type, 'cache-control': 'public, max-age=86400' } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
