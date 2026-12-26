// Working without internet: the installed app opens from the device, every screen shows
// the last data it loaded, and the studio till keeps selling. Sales made offline wait on
// this device and upload by themselves as soon as the connection is back.
import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

const KEY = 'pl.os.offline.sales';
const DEVICE = 'pl.os.device';
const listeners = new Set();
const emit = () => listeners.forEach(f => f());

export function deviceCode() {
  try {
    let d = localStorage.getItem(DEVICE);
    if (!d) { d = Math.random().toString(36).slice(2, 6).toUpperCase(); localStorage.setItem(DEVICE, d); }
    return d;
  } catch { return 'DEV'; }
}
export function queued() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } }
function store(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage full */ } emit(); }

// Pieces sold offline that the server does not know about yet, by SKU.
export function pendingBySku() {
  const m = {};
  for (const s of queued()) for (const l of s.body.lines) m[l.sku] = (m[l.sku] || 0) + (Number(l.qty) || 1);
  return m;
}

export function queueSale(body, path = '/admin/pos') {
  const list = queued();
  const n = list.length + 1 + Number(localStorage.getItem('pl.os.offline.count') || 0);
  try { localStorage.setItem('pl.os.offline.count', String(n)); } catch { /* ignore */ }
  const id = `OFF-${deviceCode()}-${String(n).padStart(4, '0')}`;
  const sale = { id, path, at: new Date().toISOString(), body: { ...body, offlineId: id, offlineAt: new Date().toISOString() }, tries: 0, error: '' };
  store([...list, sale]);
  return sale;
}

let running = false;
export async function syncSales() {
  if (running || !navigator.onLine) return { sent: 0 };
  running = true;
  let sent = 0;
  try {
    for (const s of queued()) {
      try {
        await api(s.path || '/admin/pos', { method: 'POST', body: s.body });
        store(queued().filter(x => x.id !== s.id));
        sent++;
      } catch (e) {
        if (e.offline) break;
        // The server refused it (for example the sign-in ran out): keep it and show why.
        store(queued().map(x => x.id === s.id ? { ...x, tries: x.tries + 1, error: e.message } : x));
        if (e.data?.signin) break;
      }
    }
  } finally { running = false; }
  return { sent };
}

export function useOnline() {
  const [on, setOn] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const up = () => setOn(true), down = () => setOn(false);
    window.addEventListener('online', up); window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  return on;
}

export function useQueue() {
  const [list, setList] = useState(queued);
  useEffect(() => {
    const f = () => setList(queued());
    listeners.add(f);
    const onStorage = e => { if (e.key === KEY) f(); };
    window.addEventListener('storage', onStorage);
    return () => { listeners.delete(f); window.removeEventListener('storage', onStorage); };
  }, []);
  return list;
}

// Installing the app: the browser's install prompt where there is one, instructions on iPhone and iPad.
let deferred = null;
const installListeners = new Set();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; installListeners.forEach(f => f()); });
  window.addEventListener('appinstalled', () => { deferred = null; installListeners.forEach(f => f()); });
}
export const isInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export function useInstall() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set(x => x + 1); installListeners.add(f); return () => installListeners.delete(f); }, []);
  if (isInstalled()) return { can: false, installed: true };
  if (deferred) return { can: true, prompt: async () => { deferred.prompt(); await deferred.userChoice; deferred = null; set(x => x + 1); } };
  return { can: isIos(), ios: isIos() };
}

// Turns this page into the installable app: its manifest, icon and the service worker.
export function setupApp() {
  if (typeof document === 'undefined' || document.querySelector('link[rel=manifest]')) return;
  const add = (tag, attrs) => { const el = document.createElement(tag); Object.assign(el, attrs); document.head.appendChild(el); return el; };
  add('link', { rel: 'manifest', href: '/os.webmanifest' });
  const touch = document.querySelector('link[rel=apple-touch-icon]'); if (touch) touch.href = '/icons/os-apple-180.png';
  for (const [name, content] of [['theme-color', '#1f4a35'], ['apple-mobile-web-app-capable', 'yes'], ['mobile-web-app-capable', 'yes'], ['apple-mobile-web-app-title', 'Rana Gaber'], ['apple-mobile-web-app-status-bar-style', 'black-translucent']]) {
    if (!document.querySelector(`meta[name="${name}"]`)) add('meta', { name, content });
  }
  if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => { /* not supported here */ });
}
export function forgetOfflineData() { try { navigator.serviceWorker?.controller?.postMessage('signed-out'); } catch { /* none */ } }
