import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(here, 'data');
const dbFile = path.join(dataDir, 'rana-gaber.json');
const seedFile = path.join(here, 'seed', 'catalog.json');
const mediaFile = path.join(here, 'seed', 'media.json');
const readMedia = async () => JSON.parse(await readFile(mediaFile, 'utf8'));

import { createDb, migrate } from './model.js';

async function loadSeed() {
  return createDb(JSON.parse(await readFile(seedFile, 'utf8')), await readMedia());
}

let cache = null;
let writing = Promise.resolve();

export async function getDb() {
  if (cache) return cache;
  try {
    cache = JSON.parse(await readFile(dbFile, 'utf8'));
    if (![3, 4, 5].includes(cache?.meta?.version)) throw Object.assign(new Error('old'), { code: 'ENOENT' });
    if (migrate(cache, await readMedia())) await save();
  } catch (e) {
    if (e.code !== 'ENOENT' && !(e instanceof SyntaxError)) throw e;
    cache = await loadSeed();
    await save();
  }
  return cache;
}

export async function resetDb() {
  cache = await loadSeed();
  await save();
  return cache;
}

export function save() {
  writing = writing.then(async () => {
    await mkdir(dataDir, { recursive: true });
    const tmp = `${dbFile}.tmp`;
    await writeFile(tmp, JSON.stringify(cache));
    await rename(tmp, dbFile);
  });
  return writing;
}
