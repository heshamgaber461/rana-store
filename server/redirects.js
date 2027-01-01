// English used to live under /en; it is now the main address.
export function oldSiteRedirect(p) {
  if (p === '/en' || p.startsWith('/en/')) return p.slice(3) || '/';
  if (p === '/ar' || p.startsWith('/ar/')) return p.slice(3) || '/';   // the shop is in English only
  if (p === '/erp.html') return '/#/os';
  return null;
}
