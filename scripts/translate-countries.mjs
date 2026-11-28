#!/usr/bin/env node
/**
 * translate-countries.mjs
 *
 * `src/data/site/countries.yaml` ships hand-written labels for en/fr/de/es/pt only, so the
 * contact form's country dropdown (and the dial-code select) fell back to English for the
 * other 28 locales. This script fills `label.<lang>` for every country, leaving existing
 * hand-written labels untouched.
 *
 * Usage:
 *   node scripts/translate-countries.mjs [--langs=ja,ko] [--dry-run] [--force]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import { createEngine, fixTokenSpacing } from './lib/translate-lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(ROOT, 'src/data/site/countries.yaml');
const CACHE = path.join(ROOT, '.cache/countries-cache.json');

const LANGS_ALL =
  'de pt fr es it ru pl ar nl sv no el fi da ja ko th tr id cs hr hu ro sk bg sl sr lt lv et he ms tl'.split(' ');

const argOf = (n) => {
  const a = process.argv.find((s) => s.startsWith(`--${n}=`));
  return a ? a.slice(n.length + 3) : null;
};
const LANGS = (argOf('langs') || LANGS_ALL.join(',')).split(',').filter(Boolean);
const DRY = process.argv.includes('--dry-run');
const FORCE = process.argv.includes('--force');
/** Strings per request — keeps the joined payload well under Bing's limit. */
const CHUNK = Number(argOf('chunk') || 25);

const sanitize = (value) =>
  fixTokenSpacing(
    value
      .replace(/<\/?translation>/gi, '')
      .replace(/<[^<>]*>/g, ' ')
      .replace(/[{}]/g, '')
      .replace(/[ \t\r\n]+/g, ' ')
      .trim()
  );

/** Plain YAML scalar when it is safe, otherwise a JSON-quoted one. */
const scalar = (v) => {
  const s = String(v);
  if (/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9 .'()/-]*$/.test(s) && !/:\s|#/.test(s)) return s;
  return JSON.stringify(s);
};

/**
 * Serialise the file in the shape it already uses: `value`, an indented `label` map and
 * `tel`. js-yaml would reflow the whole file, so the entries are written by hand.
 */
function write(data) {
  const lines = [
    '# ver: 1',
    '# Unified country data with translations for all 34 locales',
    '# value: canonical English name (used as form submission value)',
    '# tel: international dialing code',
    'countries:',
  ];
  for (const c of data.countries) {
    lines.push(`  - value: ${scalar(c.value)}`);
    lines.push('    label:');
    for (const lang of Object.keys(c.label)) lines.push(`      ${lang}: ${scalar(c.label[lang])}`);
    lines.push(`    tel: ${scalar(c.tel)}`);
  }
  fs.writeFileSync(FILE, lines.join('\n') + '\n', 'utf8');
}

async function main() {
  const data = yaml.load(fs.readFileSync(FILE, 'utf8'));
  const names = data.countries.map((c) => c.label.en || c.value);
  console.log(`countries=${names.length} langs=${LANGS.length}`);

  const engine = createEngine({ cacheFile: CACHE, dryRun: DRY, log: (m) => console.log(m) });
  engine.load();
  if (!DRY) await engine.refreshSession();
  if (FORCE) {
    const cache = engine.cache;
    for (const lang of LANGS) for (const n of names) delete cache[`${lang}::${n}`];
  }

  for (const lang of LANGS) {
    const missing = data.countries.filter((c) => !c.label[lang]);
    if (!missing.length) {
      console.log(`  ${lang}: complete`);
      continue;
    }
    let done = 0;
    for (let i = 0; i < names.length; i += CHUNK) {
      const slice = names.slice(i, i + CHUNK);
      const out = await engine.translateBatch(slice, lang);
      slice.forEach((name, k) => {
        const entry = data.countries.find((c) => (c.label.en || c.value) === name);
        if (entry && !entry.label[lang]) entry.label[lang] = sanitize(out[k] ?? name);
      });
      done += slice.length;
    }
    // Keep the label key order stable (en first, then the rest).
    for (const c of data.countries) {
      const ordered = {};
      for (const key of ['en', ...LANGS_ALL, ...Object.keys(c.label)]) {
        if (c.label[key] !== undefined && ordered[key] === undefined) ordered[key] = c.label[key];
      }
      c.label = ordered;
    }
    if (!DRY) {
      engine.save();
      write(data);
    }
    console.log(`  ${lang}: ${done} names`);
  }
  console.log(`api=${engine.stats.apiCalls} cache=${engine.stats.cacheHits} fail=${engine.stats.failures}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
