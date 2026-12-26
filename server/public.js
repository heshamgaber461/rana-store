// What the website may see: no costs, recipes, books or promo codes.
import { FIRST_ACCOUNTS } from './till.js';
export function publicCatalog(db, booking, { available = () => 999, sold = () => 0 } = {}) {
  const products = db.products
    .filter(p => p.status === 'active' && p.colors.length && db.variants.some(v => v.productSku === p.sku))
    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999))
    .map(p => {
      const { cost, recipe, updatedBy, ...pub } = p;
      return { ...pub, variants: db.variants.filter(v => v.productSku === p.sku).map(v => ({ sku: v.sku, color: v.color, size: v.size, available: available(v.sku) })), popularity: sold(p) };
    });
  const { promos, feedExclude, accounting, till, booking: _b, tax, ...open } = db.settings;
  // Accounts the client sends the money to: only the ones with a number, and only what she needs.
  const payTo = (till?.accounts || FIRST_ACCOUNTS).filter(a => a.active !== false && a.number && ['instapay', 'wallet'].includes(a.method)).map(a => ({ method: a.method, name: a.name, nameAr: a.nameAr || a.name, number: a.number }));
  return { products, settings: { ...open, payTo, hasPromos: (promos || []).some(x => x.active !== false) }, booking };
}
