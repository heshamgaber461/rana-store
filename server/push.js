// Notifications on the phone while the system is closed (Web Push). Free, no outside account.
// The keys are made here on first use and stay in the data.
const enc = new TextEncoder(), S = () => globalThis.crypto.subtle;
const b64 = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const raw = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const EC = { name: 'ECDH', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', namedCurve: 'P-256' };
// Only the browsers' own push services.
const HOSTS = /^https:\/\/(fcm\.googleapis\.com|[\w-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com)\//;

export async function pushKeys(db) {
  db.secrets ||= {};
  if (!db.secrets.push) {
    const k = await S().generateKey(SIGN, true, ['sign', 'verify']);
    db.secrets.push = { pub: b64(await S().exportKey('raw', k.publicKey)), jwk: await S().exportKey('jwk', k.privateKey) };
  }
  return db.secrets.push;
}
export const goodSub = s => HOSTS.test(s?.endpoint || '') && s.endpoint.length < 1000 && raw(s?.keys?.p256dh || '').length === 65 && raw(s?.keys?.auth || '').length === 16;

const hkdf = async (salt, key, info, len) => new Uint8Array(await S().deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await S().importKey('raw', key, 'HKDF', false, ['deriveBits']), len * 8));
export async function seal(sub, text) {
  const theirs = raw(sub.keys.p256dh), me = await S().generateKey(EC, true, ['deriveBits']), mine = new Uint8Array(await S().exportKey('raw', me.publicKey));
  const shared = new Uint8Array(await S().deriveBits({ name: 'ECDH', public: await S().importKey('raw', theirs, EC, false, []) }, me.privateKey, 256));
  const ikm = await hkdf(raw(sub.keys.auth), shared, join(enc.encode('WebPush: info\0'), theirs, mine), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await S().importKey('raw', await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await S().encrypt({ name: 'AES-GCM', iv: await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12) }, key, join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), mine, body);
}
async function send(keys, sub, msg, site, get) {
  const head = b64(enc.encode('{"typ":"JWT","alg":"ES256"}')), claim = b64(enc.encode(JSON.stringify({ aud: new URL(sub.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: site })));
  const k = await S().importKey('jwk', keys.jwk, SIGN, false, ['sign']), sig = b64(await S().sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(`${head}.${claim}`)));
  const r = await get(sub.endpoint, { method: 'POST', headers: { authorization: `vapid t=${head}.${claim}.${sig}, k=${keys.pub}`, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' }, body: await seal(sub, JSON.stringify(msg)), signal: AbortSignal.timeout(6000) });
  return r.status;
}
// Never throws: an order is saved whatever happens to its notification.
export async function pushTo(db, who, msg, { site = 'https://rana-store.pages.dev', get = (...a) => fetch(...a) } = {}) {
  const list = (db.helper?.subs || []).filter(who), keys = db.secrets?.push;
  if (!list.length || !keys) return [];
  return Promise.all(list.map(s => send(keys, s.sub, msg, site, get).catch(e => { console.error('push', String(e?.message || e).slice(0, 100)); return 0; })));
}
