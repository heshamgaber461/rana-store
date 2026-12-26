// Cloudflare D1 storage for the live site.
//
// The shop data keeps the same shape the routes already use (db.products,
// db.orders, db.settings ...), but in D1 every record is its own row:
//   docs(coll, k, data, pos)  one row per record (lists) or per section (objects); pos keeps list order
//   colls(name, kind)         the sections
//   ver(v)                    goes up on every save; the shop catalogue is cached per version
//   files(k, type, data)      uploads from Rana Gaber OS (the shop logo)
//
// A request reads only the sections it needs. Big lists that grow with the
// business (orders, clients, stock moves, the activity log ...) load only
// when a request touches them: the request then runs again with them loaded,
// and nothing is saved from the first run.
//
// Saving writes only the records that changed, and only if each of them is
// still as this request read it. Two orders for different pieces save side by
// side; two that compete for the same stock row are taken one after the
// other, so a piece is never sold twice and order numbers never repeat.
import { createDb, migrate } from '../model.js';
import catalog from '../seed/catalog.json';
import media from '../seed/media.json';

export class Conflict extends Error {}
class NeedData extends Error {}

// Small sections and the catalogue: read on every request.
export const CORE = ['meta', 'settings', 'secrets', 'users', 'sessions', 'products', 'variants', 'stock', 'media'];

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS docs (coll TEXT NOT NULL, k TEXT NOT NULL, data TEXT NOT NULL, pos REAL NOT NULL DEFAULT 0, PRIMARY KEY (coll, k)) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS docs_order ON docs (coll, pos)`,
  `CREATE TABLE IF NOT EXISTS colls (name TEXT PRIMARY KEY, kind TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ver (id INTEGER PRIMARY KEY CHECK (id = 1), v INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS guard (x INTEGER CHECK (x = 0))`,
  `CREATE TABLE IF NOT EXISTS files (k TEXT PRIMARY KEY, type TEXT NOT NULL, data TEXT NOT NULL)`,
  `INSERT OR IGNORE INTO ver (id, v) VALUES (1, 0)`,
];
let schemaReady = false;
export async function ensureSchema(D) {
  if (schemaReady) return;
  await D.batch(SCHEMA.map(s => D.prepare(s)));
  schemaReady = true;
}

// A record's row key: its own id or code where it has one, so two requests
// that create the same order number or stock row collide instead of doubling.
const natural = r => (r && typeof r === 'object' && !Array.isArray(r))
  ? (r.id != null ? 'id:' + r.id : r.sku && r.location ? 'sl:' + r.sku + '@' + r.location : r.sku ? 'sku:' + r.sku : null)
  : null;
const randomKey = () => 'r:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Parts of about 800 KB, sent as one JSON text per statement.
function chunks(items, size = 800_000) {
  const out = []; let cur = [], n = 0;
  for (const it of items) {
    const len = JSON.stringify(it).length + 1;
    if (cur.length && n + len > size) { out.push(cur); cur = []; n = 0; }
    cur.push(it); n += len;
  }
  if (cur.length) out.push(cur);
  return out;
}

// Gives each list item a position so the stored order matches the list,
// keeping the positions rows already have wherever the order is unchanged.
function positions(keys, oldPos) {
  const out = new Array(keys.length);
  let last = -Infinity;
  for (let i = 0; i < keys.length; i++) {
    const p = oldPos.get(keys[i]);
    if (p !== undefined && p > last) { out[i] = p; last = p; continue; }
    let next = Infinity;
    for (let j = i + 1; j < keys.length; j++) { const q = oldPos.get(keys[j]); if (q !== undefined && q > last) { next = q; break; } }
    const v = last === -Infinity ? (next === Infinity ? 0 : next - 1) : next === Infinity ? last + 1 : (last + next) / 2;
    if (!(v > last) || !(v < next)) return keys.map((_, n) => n); // no room left between two rows: number the list again
    out[i] = v; last = v;
  }
  return out;
}

export function d1Store(D, { preload = [], importOld } = {}) {
  let target = null;           // the loaded sections
  let known = new Map();       // section name -> 'arr' | 'obj'
  const orig = new Map();      // list -> Map(key -> {data, pos}); object section -> data text
  const keyOf = new WeakMap(); // record object -> its row key
  let dirty = false, replaceAll = false;
  const needed = new Set();

  const proxy = () => new Proxy(target, {
    get(t, p, r) {
      if (typeof p === 'symbol' || p in t) return Reflect.get(t, p, r);
      if (known.has(p)) { needed.add(p); throw new NeedData(p); }
      return undefined;
    },
    has(t, p) { return p in t || known.has(p); },
    ownKeys(t) {
      const miss = [...known.keys()].filter(n => !(n in t));
      if (miss.length) { miss.forEach(n => needed.add(n)); throw new NeedData(miss.join(',')); }
      return Reflect.ownKeys(t);
    },
  });

  function take(name, kind, rows) {
    if (kind === 'obj') {
      const row = rows[0];
      target[name] = row ? JSON.parse(row.data) : {};
      orig.set(name, row ? row.data : null);
      return;
    }
    const prev = new Map(), list = [];
    for (const r of rows) {
      prev.set(r.k, { data: r.data, pos: r.pos });
      const v = JSON.parse(r.data);
      if (v && typeof v === 'object') keyOf.set(v, r.k);
      list.push(v);
    }
    target[name] = list;
    orig.set(name, prev);
  }

  async function load() {
    await ensureSchema(D);
    const want = [...new Set([...CORE, ...preload])];
    const [cl, docs] = await D.batch([
      D.prepare(`SELECT name, kind FROM colls`),
      D.prepare(`SELECT coll, k, data, pos FROM docs WHERE coll IN (SELECT value FROM json_each(?1)) ORDER BY coll, pos`).bind(JSON.stringify(want)),
    ]);
    target = {};
    if (!cl.results.length) {
      // First run on D1: bring over the data from the earlier storage, or start from the catalogue.
      const old = importOld ? await importOld() : null;
      target = old || createDb(catalog, media);
      migrate(target, media);
      replaceAll = true; dirty = true;
      for (const [n, v] of Object.entries(target)) known.set(n, Array.isArray(v) ? 'arr' : 'obj');
      return;
    }
    const rowsBy = new Map();
    for (const r of docs.results) { if (!rowsBy.has(r.coll)) rowsBy.set(r.coll, []); rowsBy.get(r.coll).push(r); }
    for (const c of cl.results) {
      known.set(c.name, c.kind);
      if (want.includes(c.name)) take(c.name, c.kind, rowsBy.get(c.name) || []);
    }
    if (migrate(proxy(), media)) dirty = true;
  }

  let db = null;
  return {
    needed,
    async getDb() { if (!db) { await load(); db = proxy(); } return db; },
    async resetDb() {
      await this.getDb();
      target = createDb(catalog, media);
      known = new Map(Object.entries(target).map(([n, v]) => [n, Array.isArray(v) ? 'arr' : 'obj']));
      replaceAll = true; dirty = true; db = proxy();
      return db;
    },
    save() { dirty = true; return Promise.resolve(); },
    async flush() {
      if (!target || !dirty || needed.size) return;
      const put = [];      // [coll, k, data, pos]
      const same = [];     // [coll, k, data as read]: must still be like this
      const fresh = [];    // [coll, k]: must not exist yet
      const del = [];      // [coll, k]
      const cols = [];     // [name, kind]

      for (const [name, val] of Object.entries(target)) {
        const kind = Array.isArray(val) ? 'arr' : 'obj';
        const had = known.get(name);
        if (replaceAll || had !== kind) cols.push([name, kind]);
        if (!replaceAll && had && had !== kind) {
          // A section changed between list and object: its old rows go.
          const old = orig.get(name);
          if (old instanceof Map) for (const k of old.keys()) del.push([name, k]); else if (old != null) del.push([name, '_']);
        }
        const was = replaceAll || had !== kind ? undefined : orig.get(name);
        if (kind === 'obj') {
          const s = JSON.stringify(val ?? {});
          if (s === was) continue;
          put.push([name, '_', s, 0]);
          if (!replaceAll) { if (typeof was === 'string') same.push([name, '_', was]); else if (had !== 'arr') fresh.push([name, '_']); }
          continue;
        }
        const prev = was instanceof Map ? was : new Map();
        const seen = new Set(), keys = [], texts = [];
        for (const rec of val) {
          const isObj = rec && typeof rec === 'object';
          let k = isObj ? keyOf.get(rec) : undefined;
          if (!k || seen.has(k)) k = natural(rec);
          if (!k || seen.has(k)) k = randomKey();
          if (isObj) keyOf.set(rec, k);
          seen.add(k); keys.push(k); texts.push(JSON.stringify(rec ?? null));
        }
        const pos = positions(keys, new Map([...prev].map(([k, v]) => [k, v.pos])));
        keys.forEach((k, i) => {
          const before = prev.get(k);
          if (before && before.data === texts[i] && before.pos === pos[i]) return;
          put.push([name, k, texts[i], pos[i]]);
          if (replaceAll) return;
          if (before) same.push([name, k, before.data]); else fresh.push([name, k]);
        });
        if (!replaceAll) for (const [k, v] of prev) if (!seen.has(k)) { del.push([name, k]); same.push([name, k, v.data]); }
      }
      if (!put.length && !del.length && !cols.length) return;

      const st = [];
      // Stop the save if any of these records changed, or were created, since this request read them.
      for (const part of chunks(same))
        st.push(D.prepare(`INSERT INTO guard (x) SELECT 1 FROM json_each(?1) j WHERE (SELECT data FROM docs WHERE coll = json_extract(j.value, '$[0]') AND k = json_extract(j.value, '$[1]')) IS NOT json_extract(j.value, '$[2]')`).bind(JSON.stringify(part)));
      for (const part of chunks(fresh))
        st.push(D.prepare(`INSERT INTO guard (x) SELECT 1 FROM json_each(?1) j WHERE EXISTS (SELECT 1 FROM docs WHERE coll = json_extract(j.value, '$[0]') AND k = json_extract(j.value, '$[1]'))`).bind(JSON.stringify(part)));
      if (replaceAll) st.push(D.prepare(`DELETE FROM docs`), D.prepare(`DELETE FROM colls`));
      for (const part of chunks(del))
        st.push(D.prepare(`DELETE FROM docs WHERE (coll, k) IN (SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?1))`).bind(JSON.stringify(part)));
      for (const part of chunks(put))
        st.push(D.prepare(`INSERT INTO docs (coll, k, data, pos) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]') FROM json_each(?1) WHERE true ON CONFLICT (coll, k) DO UPDATE SET data = excluded.data, pos = excluded.pos`).bind(JSON.stringify(part)));
      for (const [name, kind] of cols)
        st.push(D.prepare(`INSERT INTO colls (name, kind) VALUES (?1, ?2) ON CONFLICT (name) DO UPDATE SET kind = excluded.kind`).bind(name, kind));
      st.push(D.prepare(`UPDATE ver SET v = v + 1 WHERE id = 1`));
      try {
        await D.batch(st);
      } catch (e) {
        if (/CHECK constraint failed/i.test(String(e.message || e))) throw new Conflict('changed meanwhile');
        throw e;
      }
      dirty = false; replaceAll = false;
    },
  };
}

// Uploaded files.
export const files = {
  async put(D, k, type, data) { await ensureSchema(D); await D.prepare(`INSERT INTO files (k, type, data) VALUES (?1, ?2, ?3) ON CONFLICT (k) DO UPDATE SET type = excluded.type, data = excluded.data`).bind(k, type, data).run(); },
  async get(D, k) { await ensureSchema(D); return D.prepare(`SELECT type, data FROM files WHERE k = ?1`).bind(k).first(); },
};
