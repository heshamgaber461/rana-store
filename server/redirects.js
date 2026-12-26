// English used to live under /en; it is now the main address.
export function oldSiteRedirect(p) {
  if (p === '/en' || p.startsWith('/en/')) return p.slice(3) || '/';
  if (p === '/erp.html') return '/#/os';
  return null;
}
