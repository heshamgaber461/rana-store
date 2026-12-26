import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The API runs inside the Vite dev server, so one window serves the
// storefront, Rana Gaber OS and /api together. Server files are loaded through
// Vite, so edits to server/ take effect without restarting.
function localApiServer() {
  return {
    name: 'local-api',
    async configureServer(server) {
      const { default: express } = await import('express');
      const fs = await import('node:fs/promises');
      const path = await import('node:path');
      const { existsSync } = await import('node:fs');
      // Writes an uploaded file into public/ so the website can show it.
      const saveAsset = async (rel, base64) => {
        const file = path.join(server.config.root, 'public', rel);
        await fs.mkdir(path.dirname(file), { recursive: true });
        await fs.writeFile(file, Buffer.from(base64, 'base64'));
        return `/${rel}`;
      };
      let app = null;
      let built = null;
      server.middlewares.use(async (req, res, next) => {
        if (!req.url.startsWith('/api/')) return next();
        try {
          const dbm = await server.ssrLoadModule('/server/db.js');
          const rm = await server.ssrLoadModule('/server/routes.js');
          if (!app || built?.[0] !== dbm || built?.[1] !== rm) {
            app = express();
            app.use('/api', express.json({ limit: '4mb' }));
            rm.mountRoutes(app, { getDb: dbm.getDb, resetDb: dbm.resetDb, save: dbm.save, saveAsset, assetExists: rel => existsSync(path.join(server.config.root, 'public', rel)) });
            app.use('/api', (err, _req, r, _next) => { console.error(err); r.status(500).json({ error: 'Something went wrong on the server.' }); });
            built = [dbm, rm];
          }
          app(req, res, next);
        } catch (e) { next(e); }
      });
    },
  };
}

// `npm run build:demo` makes a self-contained copy that runs without the API (data kept in the browser).
export default defineConfig(({ mode, isSsrBuild }) => ({
  base: mode === 'static' ? './' : '/',
  plugins: [react(), mode === 'static' ? null : localApiServer()],
  // Works on older phones and tablets too: iOS Safari 14+, Android Chrome 87+.
  build: { copyPublicDir: !isSsrBuild, target: ['es2020', 'safari14', 'chrome87', 'firefox78', 'edge88'], cssTarget: ['safari14', 'chrome87', 'firefox78', 'edge88'], ...(mode === 'static' ? { outDir: 'dist-demo', assetsInlineLimit: 0 } : {}) },
  server: { host: true, port: 5180, strictPort: true },
  preview: { proxy: { '/api': 'http://127.0.0.1:4174' } },
}));
