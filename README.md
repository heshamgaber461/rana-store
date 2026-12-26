# Rana Gaber store and studio system

- Store: `/` Arabic, `/en` English.
- Management system: `/#/os`. Orders, calendar, materials and recipes, quick sale, purchasing, invoices, accounts, reports, website control. Works without internet for bookings and quick sales, and uploads by itself.

## Where things are
- `src/store` the store. `src/lib` words, pages, search data.
- `src/os` the system. `studio.jsx` holds today, orders, calendar, materials.
- `server/bouquets.js` booking rules, deposits, stages, materials. `server/accounting.js` the books. `server/model.js` starting settings.
- `functions/api` runs the same API on Cloudflare with a D1 database bound as `DB`.
- `scripts/seed.py` builds the catalogue and photos.

## Run and test
`npm ci`, `npm run build`, `npm run serve`. Tests are in `tests/`; run them on a copy with `B=http://localhost:PORT node tests/t_studio.mjs`.

## Publish
`npm run build`, commit `dist` with the code, push. Cloudflare Pages serves `dist` (see `wrangler.toml`).
