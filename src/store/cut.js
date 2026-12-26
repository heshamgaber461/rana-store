// Bouquets with a transparent copy can be held; a new one shows its photo until it has one.
const CUT = /^[WEFK]-(0[1-9]|1[0-2])$/;
export const canHold = p => CUT.test(p?.sku || '');
export const cut = p => (canHold(p) ? `/images/cut/${p.sku.toLowerCase()}.webp` : p?.colors[0].images[0]);
