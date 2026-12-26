// Password hashing and sessions for Rana Gaber OS. Uses Web Crypto, which is
// available both in Node and in the browser build.
const subtle = globalThis.crypto.subtle;
// 100,000 is the most Cloudflare's Web Crypto allows. Older accounts keep their
// own count (user.iter, 120,000 when missing) until the password is next changed.
const ITER = 100000;
const LEGACY_ITER = 120000;
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

export function randomHex(bytes = 16) {
  const a = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(a);
  return hex(a);
}

export async function hashPassword(password, salt = randomHex(16), iter = ITER) {
  const key = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: iter }, key, 256);
  return { salt, hash: hex(bits), iter };
}

export async function checkPassword(user, password) {
  if (!user?.hash) return false;
  const { hash } = await hashPassword(String(password || ''), user.salt, user.iter || LEGACY_ITER);
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ user.hash.charCodeAt(i);
  return diff === 0 && hash.length === user.hash.length;
}

export const publicUser = u => ({ id: u.id, username: u.username, name: u.name, role: u.role, active: u.active, createdAt: u.createdAt, lastLogin: u.lastLogin || null, mustChange: !!u.mustChange, recoveryAt: u.recovery?.at || null, email: u.email || '' });

// A recovery code opens "Forgot your password?" once. Only its SHA-256 is kept.
// 16 characters from 32, without the ones people mix up (0/O, 1/I).
const CODE_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const plainCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const randomCode = n => { const a = new Uint8Array(n); globalThis.crypto.getRandomValues(a); return [...a].map(b => CODE_CHARS[b % 32]).join(''); };
// The short code that goes by email; it lasts minutes and allows a few tries.
export async function newMailCode() { const raw = randomCode(8); return { code: raw.match(/.{4}/g).join('-'), hash: await tokenHash(raw) }; }
export async function newRecovery() {
  const raw = randomCode(16);
  return { code: raw.match(/.{4}/g).join('-'), recovery: { hash: await tokenHash(raw), at: new Date().toISOString() } };
}
export async function checkRecovery(user, code) {
  const raw = plainCode(code);
  if (!user?.recovery?.hash || raw.length !== 16) return false;
  return (await tokenHash(raw)) === user.recovery.hash;
}

// Session tokens are stored only as their SHA-256, so a copy of the data file
// cannot be used to sign in.
export async function tokenHash(token) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(token)));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// A password must be at least 10 characters with a letter and a number,
// and not one of the passwords people guess first.
const COMMON = ['password', 'rana', 'gaber', 'qwerty', '123456', 'admin', 'welcome', 'letmein', 'iloveyou'];
export function passwordProblem(pw) {
  const s = String(pw || '');
  if (s.length < 10) return 'Use at least 10 characters.';
  if (!/[a-z]/i.test(s) || !/\d/.test(s)) return 'Use letters and numbers together.';
  if (COMMON.some(w => s.toLowerCase().includes(w)) && s.length < 14) return 'That password is too easy to guess.';
  return '';
}

// Simple in-memory rate limiter: count events per key inside a time window.
const buckets = new Map();
export function tooMany(key, max, windowMs) {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || b.reset < now) { b = { n: 0, reset: now + windowMs }; buckets.set(key, b); }
  b.n += 1;
  if (buckets.size > 20000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  return b.n > max ? Math.ceil((b.reset - now) / 1000) : 0;
}
export function clearLimit(key) { buckets.delete(key); }
