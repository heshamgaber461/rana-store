// Arabic for Rana Gaber OS. The screens are written in English; when Arabic is
// on, every piece of text on the page is swapped for its Egyptian Arabic wording
// as it appears (menus, buttons, tables, messages from the server), and the page
// turns right-to-left. Switching language reloads the page.
import { AR, AR_PATTERNS } from './ar.js';
import { MORE, MORE_PATTERNS } from './ar-rana.js';
import { DEFAULT_ZONES_AR } from './zones.js';

Object.assign(AR, DEFAULT_ZONES_AR, MORE);
// Bouquet names, kept from the last visit so the first screen is Arabic too.
try { Object.assign(AR, JSON.parse(localStorage.getItem('rg.os.names') || '{}')); } catch { /* none yet */ }
export async function loadNames(api) {
  const d = await api('/catalog'), m = {};
  for (const p of d.products) if (p.nameAr) m[p.name] = p.nameAr;
  for (const c of d.settings.categories || []) m[c.en] = c.ar;
  Object.assign(AR, m); try { localStorage.setItem('rg.os.names', JSON.stringify(m)); } catch { /* full */ }
}

const KEY = 'pl.os.lang';
export const getLang = () => { try { return localStorage.getItem(KEY) || 'ar'; } catch { return 'ar'; } };
export const setLang = l => { try { localStorage.setItem(KEY, l); } catch { /* private mode */ } window.location.reload(); };

AR.EGP = 'ج.م';
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATTERNS = Object.entries({ ...MORE_PATTERNS, ...AR_PATTERNS }).map(([en, ar]) => {
  const names = [];
  const re = new RegExp('^' + esc(en).replace(/\\\{(\d)\\\}/g, (_m, n) => { names.push(n); return '(.+?)'; }) + '$');
  return { re, ar, names };
});

export function arabic(text) {
  const t = text.replace(/\s+/g, ' ').trim();
  if (!t || !/[A-Za-z]/.test(t)) return null;
  if (AR[t]) return AR[t];
  for (const p of PATTERNS) {
    const m = t.match(p.re);
    if (m) return p.ar.replace(/\{(\d)\}/g, (_x, n) => { const v = m[p.names.indexOf(n) + 1] ?? ''; return arabic(v) || v; });
  }
  return null;
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'KBD', 'PRE']);
const ATTRS = ['placeholder', 'title', 'aria-label'];

function doText(node) {
  if (node.__ar !== undefined && node.data === node.__ar) return;
  const p = node.parentElement;
  if (!p || SKIP.has(p.tagName) || p.closest('[data-notr]')) return;
  const ar = arabic(node.data);
  if (ar == null) return;
  const lead = node.data.match(/^\s*/)[0], tail = node.data.match(/\s*$/)[0];
  node.__ar = lead + ar + tail;
  node.data = node.__ar;
}
function doEl(el) {
  if (el.closest?.('[data-notr]')) return;
  for (const a of ATTRS) {
    const v = el.getAttribute?.(a);
    if (!v || el[`__ar_${a}`] === v) continue;
    const ar = arabic(v);
    if (ar != null) { el[`__ar_${a}`] = ar; el.setAttribute(a, ar); }
  }
}
function walk(root) {
  if (root.nodeType === 3) return doText(root);
  if (root.nodeType !== 1 || SKIP.has(root.tagName)) return;
  doEl(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
}

export function startArabic() {
  document.documentElement.dir = 'rtl';
  document.documentElement.lang = 'ar';
  document.body.classList.add('os-ar');
  walk(document.body);
  const mo = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doEl(m.target);
      else m.addedNodes.forEach(walk);
    }
  });
  mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  return () => { mo.disconnect(); document.body.classList.remove('os-ar'); };
}
