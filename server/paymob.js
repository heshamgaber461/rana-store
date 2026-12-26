// Paymob (Egypt) card and wallet payments through the Intention API and
// Unified Checkout. The secret key and HMAC secret stay on the server.
//
// Flow: the store creates the order, the server creates a Paymob intention
// for it and sends the shopper to Paymob's checkout page. Paymob then calls
// notification_url (server to server) and sends the shopper back to
// redirection_url; both carry an HMAC that is checked before the order is
// marked paid.
const subtle = globalThis.crypto.subtle;

export const PAYMOB_DEFAULTS = {
  apiBase: 'https://accept.paymob.com',
  checkoutBase: 'https://eg.checkout.paymob.com/',
};

// Field order Paymob uses for the transaction HMAC (SHA-512).
const POST_KEYS = ['amount_cents', 'created_at', 'currency', 'error_occured', 'has_parent_transaction', 'obj.id', 'integration_id', 'is_3d_secure', 'is_auth', 'is_capture', 'is_refunded', 'is_standalone_payment', 'is_voided', 'order.id', 'owner', 'pending', 'source_data.pan', 'source_data.sub_type', 'source_data.type', 'success'];
const GET_KEYS = POST_KEYS.map(k => (k === 'obj.id' ? 'id' : k === 'order.id' ? 'order_id' : k));

const pick = (o, path) => path.split('.').reduce((v, k) => (v == null ? v : v[k]), o);
const str = v => (v === true ? 'true' : v === false ? 'false' : v == null ? '' : String(v));

async function hmacHex(secret, text) {
  const key = await subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const sig = await subtle.sign('HMAC', key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const same = (a, b) => { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

// Processed callback: JSON body { type, obj }, hmac in the query string.
export async function verifyProcessed(body, hmac, secret) {
  const obj = body?.obj || {};
  const text = POST_KEYS.map(k => str(k === 'obj.id' ? obj.id : pick(obj, k))).join('');
  return same(await hmacHex(secret, text), String(hmac || '').toLowerCase());
}

// Response callback: flat query string, hmac included.
export async function verifyResponse(query, secret) {
  const text = GET_KEYS.map(k => str(query[k])).join('');
  return same(await hmacHex(secret, text), String(query.hmac || '').toLowerCase());
}

// Creates an intention for an order and returns the checkout address.
export async function createCheckout({ config, secrets, order, siteUrl }) {
  if (typeof fetch !== 'function') throw new Error('Card payments need the server.');
  const ids = String(config.integrationIds || '').split(/[\s,]+/).filter(Boolean).map(x => (/^\d+$/.test(x) ? Number(x) : x));
  if (!secrets?.secretKey || !config.publicKey || !ids.length) throw new Error('Card payments are not set up yet.');
  const [first, ...rest] = String(order.customer || 'Customer').trim().split(/\s+/);
  const amount = Math.round(order.total * 100);
  const items = order.lines.map(l => ({ name: `${l.name} ${l.color}${l.size !== 'OS' ? ` ${l.size}` : ''}`.slice(0, 50), amount: Math.round(l.price * 100), quantity: l.qty, description: l.sku }));
  if (order.shipping) items.push({ name: 'Delivery', amount: Math.round(order.shipping * 100), quantity: 1, description: 'Delivery' });
  // With a promo code the line prices no longer add up to the total: send one line for the whole order.
  if (order.discount || order.installation) items.splice(0, items.length, { name: `Rana Gaber order ${order.id}`.slice(0, 50), amount, quantity: 1, description: order.promo ? `Promo ${order.promo}` : 'Order' });
  const body = {
    amount,
    currency: 'EGP',
    payment_methods: ids,
    items,
    billing_data: {
      first_name: first || 'Customer', last_name: rest.join(' ') || '-',
      phone_number: order.phone, email: order.email || 'na@rana-store.pages.dev',
      street: order.address || order.area || 'NA', city: order.area || 'Cairo', country: 'EG',
      apartment: 'NA', floor: 'NA', building: 'NA', state: 'NA', postal_code: 'NA',
    },
    special_reference: `${order.id}-${Date.now().toString(36)}`,
    notification_url: `${siteUrl}/api/payments/paymob/webhook`,
    redirection_url: `${siteUrl}/api/payments/paymob/return`,
    extras: { order_id: order.id },
  };
  const res = await fetch(`${(config.apiBase || PAYMOB_DEFAULTS.apiBase).replace(/\/$/, '')}/v1/intention/`, {
    method: 'POST',
    headers: { Authorization: `Token ${secrets.secretKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.client_secret) {
    const msg = data.detail || data.message || JSON.stringify(data).slice(0, 200);
    throw new Error(`Paymob refused the payment request (${res.status}): ${msg}`);
  }
  const base = (config.checkoutBase || PAYMOB_DEFAULTS.checkoutBase).replace(/\/?$/, '/');
  return {
    intentionId: data.id, reference: body.special_reference,
    checkoutUrl: `${base}?publicKey=${encodeURIComponent(config.publicKey)}&clientSecret=${encodeURIComponent(data.client_secret)}`,
  };
}
