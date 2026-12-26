import { StrictMode, useEffect, useState, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './lib/fonts.css';
import Store from './store/Store.jsx';
import { STATIC } from './lib/api.js';
import { cleanHref } from './lib/seo.js';
import { navigate } from './lib/nav.js';

const RanaOS = lazy(() => import('./os/RanaOS.jsx'));

// The storefront uses real paths (/wedding, /en/products/...) so search
// engines can crawl every page. Rana Gaber OS stays under /#/os. The offline demo
// build keeps hash routes because it runs from a single file.
const current = () => {
  // short address for the system
  if (/^\/admin\/?$/.test(window.location.pathname)) window.history.replaceState(null, '', '/#/os');
  const h = window.location.hash;
  if (h === '#os' || h.startsWith('#/os')) return { os: true, route: h.replace(/^#\/?os/, '') || '/' };
  if (STATIC) return { os: false, route: h.slice(1) || '/' };
  // old #/shop?cat=pendants style links move to their clean path
  if (h.startsWith('#/')) {
    const to = cleanHref(h);
    window.history.replaceState(null, '', to);
    return { os: false, route: to };
  }
  return { os: false, route: window.location.pathname + window.location.search };
};

function useRoute() {
  const [r, setR] = useState(current);
  useEffect(() => {
    const on = () => setR(current());
    window.addEventListener('hashchange', on);
    window.addEventListener('popstate', on);
    window.addEventListener('pl:navigate', on);
    // same-site links change the page without a reload
    const click = e => {
      if (STATIC || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const href = a.getAttribute('href');
      if (!href.startsWith('/') || href.startsWith('//') || href.startsWith('/api/') || href.startsWith('/images/')) return;
      e.preventDefault();
      navigate(href);
    };
    document.addEventListener('click', click);
    return () => {
      window.removeEventListener('hashchange', on);
      window.removeEventListener('popstate', on);
      window.removeEventListener('pl:navigate', on);
      document.removeEventListener('click', click);
    };
  }, []);
  return r;
}

function App() {
  const { os, route } = useRoute();
  if (os) return <Suspense fallback={<div className="os-boot">رانا جابر</div>}><RanaOS route={route} /></Suspense>;
  return <Store url={route} />;
}

// Which ad or post brought this visit, kept until she books.
try { const q = new URLSearchParams(window.location.search); if (q.get('utm_source')) sessionStorage.setItem('rg.utm', JSON.stringify({ source: q.get('utm_source'), campaign: q.get('utm_campaign') || '' })); } catch { /* private mode */ }

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
