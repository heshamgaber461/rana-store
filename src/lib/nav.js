// Moves the storefront to another page without a reload.
export const STATIC_MODE = false;

export function navigate(to, { replace = false } = {}) {
  if (STATIC_MODE) { window.location.hash = to; return; }
  if (replace) window.history.replaceState(null, '', to); else window.history.pushState(null, '', to);
  window.dispatchEvent(new Event('pl:navigate'));
  window.scrollTo({ top: 0, behavior: 'instant' });
}
