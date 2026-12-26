const TOKEN_KEY = 'pl.os.token';
let token = (() => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } })();
export const getToken = () => token;
export function setToken(t) {
  token = t || '';
  try { if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ }
}
let onSignedOut = () => {};
export const whenSignedOut = fn => { onSignedOut = fn; };

export const STATIC = false;

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { 'x-pl-token': token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // No connection at all: screens that can work without internet catch this.
    const err = new Error('No internet connection. Try again when the connection is back.'); err.offline = true; throw err;
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 503 && data.offline) { const err = new Error(data.error); err.offline = true; throw err; }
  if (res.status === 401 && data.signin) { setToken(''); onSignedOut(); }
  if (!res.ok) { const err = new Error(data.error || `Request failed (${res.status})`); err.data = data; err.status = res.status; throw err; }
  return data;
}

export const egp = (n, lang = 'en') => {
  const v = Math.round(Number(n) || 0).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US');
  return lang === 'ar' ? `${v} ج.م` : `EGP ${v}`;
};
export const num = n => Math.round(Number(n) || 0).toLocaleString('en-US');
export const shortDate = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const dateTime = iso => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

// Every product photo now sits on the same pure white backdrop.
export const tone = () => '#ffffff';
export const asset = src => src || '';
// Smaller copies made by scripts/variants.py: <name>.w480.webp (and .w960.webp for wide pictures).
const VAR_RE = /^\/(u\/)?images\/(catalog|brand|uploads)\/.+\.webp$/;
const vname = (src, w) => src.replace(/\.webp$/, `.w${w}.webp`);
export const small = src => (!STATIC && VAR_RE.test(src || '') ? asset(vname(src, 480)) : asset(src || ''));
export const pic = (src, sizes, big = 760) => {
  if (STATIC || !VAR_RE.test(src || '')) return { src: asset(src || '') };
  return { src: asset(src), srcSet: `${encodeURI(asset(vname(src, 480)))} 480w, ${encodeURI(asset(src))} ${big}w`, sizes };
};
export const wide = src => {
  if (STATIC || !/^\/images\/brand\/.+\.webp$/.test(src || '')) return { src: asset(src || '') };
  return { src: asset(src), srcSet: `${encodeURI(asset(vname(src, 960)))} 960w, ${encodeURI(asset(src))} 1672w`, sizes: '100vw' };
};
export const original = src => src;
