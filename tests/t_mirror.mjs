// The mirror's own matching, and how it treats the model's answers.
import express from 'express'; import fs from 'node:fs'; import { mountMirror, budget } from '../server/mirror.js';
const products = JSON.parse(fs.readFileSync(new URL('../server/seed/catalog.json', import.meta.url))).products;
let ok = 0, bad = 0; const t = (n, v) => { v ? ok++ : (bad++, console.log('FAILED', n)); };
t('budget', budget('under 1,500 in 2027') === 1500 && budget('لحد ١٢٠٠') === 1200 && budget('two people') === 0);
const serve = ai => new Promise(r => { const app = express(); app.use(express.json({ limit: '500kb' })); mountMirror(app, { wrap: f => f, getDb: async () => ({ products }), tooMany: () => 0, ipOf: () => 'x', ai }); const s = app.listen(0, () => r({ s, ask: b => fetch(`http://localhost:${s.address().port}/api/mirror`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then(async x => ({ status: x.status, ...(await x.json()) })) })); });
const price = x => products.find(p => p.sku === x.sku).price;
let a = await serve(null), r = await a.ask({ text: 'big navy wrapped' }); t('navy', r.picks[0].sku === 'E-01' && r.picks.length === 3 && r.from === 'words');
r = await a.ask({ text: 'white, up to 1000' }); t('inside budget', r.picks.every(x => price(x) <= 1000));
r = await a.ask({ text: 'كتب كتاب أبيض ولولي', lang: 'ar' }); t('arabic', /[ء-ي]/.test(r.picks[0].why) && r.picks[0].sku.startsWith('K'));
t('empty', (await a.ask({})).status === 400); t('photo without the model', (await a.ask({ photo: 'data:image/jpeg;base64,' + 'A'.repeat(200) })).status === 503); a.s.close();
let sent; a = await serve({ run: async (_m, q) => { sent = q; return { response: 'Sure! {"heard":"Pearls","picks":[{"sku":"Z-99","why":"no"},{"sku":"k-10","why":"Pearls."},{"sku":"K-10","why":"Again."}]}' }; } });
r = await a.ask({ text: 'pearls up to 1000' }); t('unknown and repeated codes are dropped, list is filled', r.from === 'ai' && r.picks[0].sku === 'K-10' && r.picks.length === 3 && new Set(r.picks.map(x => x.sku)).size === 3);
t('the model only sees what she can pay', !sent.messages[0].content.includes('W-03 |')); a.s.close();
a = await serve({ run: async () => { throw new Error('over the daily limit'); } }); r = await a.ask({ text: 'red' }); t('model down', r.from === 'words' && r.picks.length === 3); a.s.close();
console.log(bad ? `${bad} FAILED` : `ALL OK MIRROR (${ok})`);
