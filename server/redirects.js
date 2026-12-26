// The early store had Arabic under /ar; Arabic is now the main address.
export function oldSiteRedirect(p) {
  if (p === '/ar' || p.startsWith('/ar/')) return p.slice(3) || '/';
  if (p === '/erp.html') return '/#/os';
  return null;
}
