#!/usr/bin/env node
/**
 * translate-i18n-values.mjs
 *
 * Re-translates a handful of UI strings in `src/data/site/i18n-config.json` (the
 * single source for `src/i18n/generated/ui/*`). Most UI strings are handled by
 * `translate-i18n-keys.mjs` (sameAsEn only) and `translate-pages.mjs` (page YAML);
 * this script exists for values that are English *paraphrases* of the EN source, so
 * the sameAsEn check never sees them (Greek/Finnish people + tech-specs blocks), and
 * for new keys that must be filled in every locale in one go.
 *
 * Usage:
 *   node scripts/translate-i18n-values.mjs --keys=people.statStaff,people.statEngineers
 *   node scripts/translate-i18n-values.mjs --keys-file=keys.txt --langs=el,fi --force
 *   node scripts/translate-i18n-values.mjs --keys=… --dry-run
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEngine } from './lib/translate-lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG = path.join(ROOT, 'src/data/site/i18n-config.json');
const CACHE_FILE = path.join(ROOT, '.cache/i18n-values-cache.json');

const argOf = (n) => {
  const a = process.argv.find((s) => s.startsWith(`--${n}=`));
  return a ? a.slice(n.length + 3) : null;
};
const DRY_RUN = process.argv.includes('--dry-run');
const FORCE = process.argv.includes('--force');

const keysArg = argOf('keys');
const keysFile = argOf('keys-file');
const KEYS = (keysArg || (keysFile ? fs.readFileSync(path.resolve(ROOT, keysFile), 'utf8') : ''))
  .split(/[\n,]/)
  .map((s) => s.trim())
  .filter(Boolean);

const data = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
const EN = data.en;
const LANGS = (
  argOf('langs') ||
  Object.keys(data)
    .filter((l) => l !== 'en')
    .join(',')
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

if (!KEYS.length) {
  console.error('no keys given (--keys=… or --keys-file=…)');
  process.exit(1);
}
for (const k of KEYS) {
  if (!(k in EN)) {
    console.error(`unknown key: ${k}`);
    process.exit(1);
  }
}

const engine = createEngine({ cacheFile: CACHE_FILE, dryRun: DRY_RUN, log: (m) => console.log(m) });

async function main() {
  engine.load();
  if (!DRY_RUN) await engine.refreshSession();
  let changed = 0;
  for (const lang of LANGS) {
    const block = (data[lang] = data[lang] || {});
    const todo = KEYS.filter((k) => FORCE || !block[k] || block[k] === EN[k]);
    if (!todo.length) continue;
    const out = await engine.translateBatch(
      todo.map((k) => EN[k]),
      lang
    );
    todo.forEach((k, i) => {
      block[k] = out[i];
      changed++;
    });
    console.log(`  ${lang}: ${todo.length} strings`);
    if (!DRY_RUN) engine.save();
  }
  if (!DRY_RUN) {
    fs.writeFileSync(CONFIG, JSON.stringify(data, null, 2) + '\n', 'utf8');
  }
  console.log(`updated ${changed} values; api=${engine.stats.apiCalls} cache=${engine.stats.cacheHits}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
