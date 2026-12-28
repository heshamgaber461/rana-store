// The search and share tags of one page, as HTML. Used when the pages are built and by functions/[[path]].js.
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function head(m) {
  const tags = [
    `<title>${esc(m.title)}</title>`,
    m.description && `<meta name="description" content="${esc(m.description)}">`,
    `<meta name="robots" content="${m.robots}">`,
    m.canonical && `<link rel="canonical" href="${m.canonical}">`,
    ...(m.alternates ? Object.entries(m.alternates).map(([hl, href]) => `<link rel="alternate" hreflang="${hl}" href="${href}">`) : []),
    `<meta property="og:title" content="${esc(m.title)}">`,
    m.description && `<meta property="og:description" content="${esc(m.description)}">`,
    `<meta property="og:type" content="${m.page === 'product' ? 'product' : 'website'}">`,
    `<meta property="og:image" content="${esc(m.image)}">`,
    `<meta property="og:locale" content="${m.lang === 'ar' ? 'ar_EG' : 'en_EG'}">`,
    m.canonical && `<meta property="og:url" content="${m.canonical}">`,
    m.jsonld && `<script type="application/ld+json" data-seo="1">${JSON.stringify(m.jsonld).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean);
  return tags.join('\n    ');
}
