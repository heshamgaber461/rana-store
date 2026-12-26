// Ad and analytics tags. Nothing loads until an ID is saved in Rana Gaber OS > Settings > Tracking.
let ready = false, ids = {};
const ok = {
  meta: v => /^\d{10,20}$/.test(v || ''),
  tiktok: v => /^[A-Z0-9]{10,30}$/i.test(v || ''),
  ga4: v => /^G-[A-Z0-9]{4,15}$/i.test(v || ''),
};
const script = src => { const s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); };

export function initTracking(t = {}) {
  if (ready || typeof window === 'undefined') return;
  ids = { meta: ok.meta(t.metaPixel) && t.metaPixel, tiktok: ok.tiktok(t.tiktokPixel) && t.tiktokPixel, ga4: ok.ga4(t.ga4) && t.ga4 };
  if (!ids.meta && !ids.tiktok && !ids.ga4) return;
  ready = true;
  if (ids.meta) {
    const f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
    if (!window._fbq) window._fbq = f;
    f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
    script('https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', ids.meta);
  }
  if (ids.tiktok) {
    const q = window.ttq = window.ttq || [];
    q.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie'];
    q.setAndDefer = (o, m) => { o[m] = function () { o.push([m].concat([].slice.call(arguments, 0))); }; };
    q.methods.forEach(m => q.setAndDefer(q, m));
    script(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${ids.tiktok}&lib=ttq`);
  }
  if (ids.ga4) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', ids.ga4, { send_page_view: false });
    script(`https://www.googletagmanager.com/gtag/js?id=${ids.ga4}`);
  }
}

// One call per event; each tag gets its own names.
export function track(event, d = {}) {
  if (!ready) return;
  const value = d.value != null ? Number(d.value) : undefined;
  const items = d.items || [];
  try {
    if (ids.meta) {
      const map = { PageView: 'PageView', ViewContent: 'ViewContent', AddToCart: 'AddToCart', InitiateCheckout: 'InitiateCheckout', Purchase: 'Purchase', Contact: 'Contact' };
      const p = event === 'PageView' ? undefined : { currency: 'EGP', value, content_type: 'product', content_ids: items.map(i => i.id), contents: items.map(i => ({ id: i.id, quantity: i.qty || 1 })), num_items: items.reduce((a, i) => a + (i.qty || 1), 0) || undefined };
      window.fbq('track', map[event], p, d.eventId ? { eventID: d.eventId } : undefined);
    }
    if (ids.tiktok) {
      if (event === 'PageView') window.ttq.page();
      else window.ttq.track({ ViewContent: 'ViewContent', AddToCart: 'AddToCart', InitiateCheckout: 'InitiateCheckout', Purchase: 'CompletePayment', Contact: 'Contact' }[event], { currency: 'EGP', value, contents: items.map(i => ({ content_id: i.id, quantity: i.qty || 1, price: i.price })) });
    }
    if (ids.ga4) {
      const g = { PageView: 'page_view', ViewContent: 'view_item', AddToCart: 'add_to_cart', InitiateCheckout: 'begin_checkout', Purchase: 'purchase', Contact: 'generate_lead' }[event];
      window.gtag('event', g, event === 'PageView' ? { page_location: window.location.href, page_title: document.title } : { currency: 'EGP', value, transaction_id: d.eventId, items: items.map(i => ({ item_id: i.id, item_name: i.name, price: i.price, quantity: i.qty || 1 })) });
    }
  } catch { /* a blocked tag never breaks the shop */ }
}
