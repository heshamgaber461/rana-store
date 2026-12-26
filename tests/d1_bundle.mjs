const { build } = await import(process.env.ONLINE + '/node_modules/rolldown/dist/index.mjs');
await build({ input: process.env.ONLINE + '/functions/api/[[path]].js', external: [/^cloudflare:/], output: { file: (process.env.OUT || '/tmp') + '/d1-api.mjs', format: 'esm', codeSplitting: false }, platform: 'node', logLevel: 'silent' });
