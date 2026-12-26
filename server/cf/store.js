// Firebase Realtime Database storage for the live site. The whole shop data
// is one JSON document (the same file the local version keeps on disk),
// written back only when a request changed it. Firebase's ETag stops two
// requests at the same moment from overwriting each other's changes.
import { createDb, migrate } from '../model.js';
import catalog from '../seed/catalog.json';
import media from '../seed/media.json';

export const FIREBASE_URL = 'https://old-storage-not-used.invalid';

export class Conflict extends Error {}

export function firebase(env) {
  const base = (env.FIREBASE_URL || FIREBASE_URL).replace(/\/$/, '');
  const secret = env.FIREBASE_SECRET;
  if (!secret) throw new Error('FIREBASE_SECRET is not set in Cloudflare.');
  const at = p => `${base}/ranagaber/${p}.json?auth=${encodeURIComponent(secret)}`;
  return {
    async read(p, withTag = false) {
      const r = await fetch(at(p), { headers: withTag ? { 'X-Firebase-ETag': 'true' } : {} });
      if (!r.ok) throw new Error(`Firebase read failed (${r.status})`);
      return { value: await r.json(), etag: r.headers.get('ETag') };
    },
    async write(p, value, etag) {
      const r = await fetch(at(p), { method: 'PUT', headers: { 'content-type': 'application/json', ...(etag ? { 'if-match': etag } : {}) }, body: JSON.stringify(value) });
      if (r.status === 412) throw new Conflict('changed meanwhile');
      if (!r.ok) throw new Error(`Firebase write failed (${r.status})`);
    },
  };
}

// One store per request: loads the data on first use and saves it at the end.
export function requestStore(fb) {
  let db = null, etag = null, dirty = false;
  const seed = () => createDb(catalog, media);
  return {
    async getDb() {
      if (db) return db;
      const got = await fb.read('db', true);
      etag = got.etag;
      if (typeof got.value === 'string') {
        db = JSON.parse(got.value);
        if (migrate(db, media)) dirty = true;
      } else { db = seed(); dirty = true; }
      return db;
    },
    async resetDb() { await this.getDb(); db = seed(); dirty = true; return db; },
    save() { dirty = true; return Promise.resolve(); },
    async flush() { if (db && dirty) { await fb.write('db', JSON.stringify(db), etag); dirty = false; } },
  };
}

// Uploaded files (the shop logo) live in Firebase too and are served from /u/...
export const fileKey = rel => String(rel).replace(/[^a-zA-Z0-9_-]/g, '_');
