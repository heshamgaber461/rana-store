// Barcodes: EAN-13 check digits and in-store codes for items that arrive without one.
export function ean13(first12) {
  const d = String(first12).split('').map(Number);
  const sum = d.reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0);
  return String(first12) + ((10 - (sum % 10)) % 10);
}
export const validEan = c => /^\d{13}$/.test(c) && ean13(c.slice(0, 12)) === c;

// Items without a barcode get an in-store EAN-13 (starting 200) so they can be labelled and scanned.
export function assignBarcodes(db) {
  if (!Array.isArray(db.variants) || !db.variants.some(v => !v.barcode)) return false;
  db.meta ||= {}; db.meta.seq ||= {};
  const used = new Set(db.variants.map(v => v.barcode).filter(Boolean));
  for (const v of db.variants) {
    if (v.barcode) continue;
    let code;
    do { db.meta.seq.BARCODE = (db.meta.seq.BARCODE || 0) + 1; code = ean13(`200${String(db.meta.seq.BARCODE).padStart(9, '0')}`); } while (used.has(code));
    v.barcode = code; used.add(code);
  }
  return true;
}
