// Lists the files the installed app keeps on the device, and stamps the service worker with this build.
import fs from 'node:fs';
import path from 'node:path';
const dist = 'dist';
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(dist).map(f => '/' + path.relative(dist, f).split(path.sep).join('/'))
  .filter(f => /^\/assets\/.*\.(js|css)$/.test(f) || f.startsWith('/fonts/') || f.startsWith('/icons/') || f.startsWith('/wasm/') || /^\/images\/catalog\/.*\.w480\.webp$/.test(f) || /^\/images\/brand\/(logo|studio)/.test(f))
  .filter(f => !f.endsWith('.gz') && !f.endsWith('.br'));
const build = Date.now().toString(36);
fs.writeFileSync(path.join(dist, 'precache.json'), JSON.stringify({ build, files }));
const sw = path.join(dist, 'sw.js');
fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace('__BUILD__', build));
console.log(`App cache: ${files.length} files, build ${build}`);
// The compressed copies were made before the stamp; drop them so the stamped file is served.
for (const f of ['sw.js.br', 'sw.js.gz']) { try { fs.unlinkSync(path.join(dist, f)); } catch { /* none */ } }
