#!/usr/bin/env node
/**
 * translate-yaml-values.mjs
 *
 * `scripts/translate-pages.mjs` creates a locale YAML only when the file is missing, and
 * skips a set of "non text" keys (`tag`, `badge`, `source`, `cta_text`, …). Values added to
 * the English YAML afterwards therefore stay English inside already-translated locale files
 * (`de/brand-global-presence` region names, `ko/factory` supplier labels, the product feature
 * bullets, …).
 *
 * This script walks `src/data/pages/<file>.yaml` and `src/data/pages/<lang>/<file>.yaml`
 * side by side, collects the string values that are still byte-identical to the English
 * source, and replaces those exact `key: value` lines in place (the file layout, comments and
 * every already-translated value are preserved).
 *
 * Usage:
 *   node scripts/translate-yaml-values.mjs --report        # list the candidates, no API calls
 *   node scripts/translate-yaml-values.mjs [--langs=de,ko] [--dry-run] [--force]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import { createEngine } from './lib/translate-lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = path.join(ROOT, 'src/data/pages');
const SITE = path.join(ROOT, 'src/data/site');
const CACHE = path.join(ROOT, '.cache/yaml-values-cache.json');

const argOf = (n) => {
  const a = process.argv.find((s) => s.startsWith(`--${n}=`));
  return a ? a.slice(n.length + 3) : null;
};
const ONLY = argOf('langs')?.split(',').filter(Boolean) ?? null;
const ALLOW_FILE = argOf('allow');
const DRY = process.argv.includes('--dry-run');
const REPORT = process.argv.includes('--report');
const FORCE = process.argv.includes('--force');
/** `--allow-brand` also accepts allow-listed values that mention the brand (`… alt` texts). */
const ALLOW_BRAND = process.argv.includes('--allow-brand');

/** Keys whose values are code, identifiers or already handled elsewhere. */
const NON_TEXT = new Set([
  'src',
  'href',
  'icon',
  'id',
  'link',
  'image',
  'url',
  'cta_href',
  'slug',
  'path',
  'color',
  'variant',
  'type',
  'amount',
  'rating',
  'email_to',
  'default_country_code',
  'optionsKey',
  'name',
  'author',
]);

/** Materials, standards and brand words that read the same in every language. */
const KEEP = new Set([
  'PVC',
  'Hypalon',
  'Hypalon CSM',
  'EVA',
  'CSM',
  'TPU',
  'SUP',
  'RIB',
  'ISO 9001',
  'CE',
  'RoHS',
  'REACH',
  'OEM',
  'ODM',
  'MOQ',
  'FOB',
  'Drop-Stitch',
  'Drop-stitch',
]);

const shouldLocalize = (value) => {
  const v = value.trim();
  if (ALLOW && !ALLOW.has(v)) return false;
  if (v.length < 2 || KEEP.has(v)) return false;
  if (!/[a-zA-Z]{2,}/.test(v)) return false;
  if (/^(https?:|\/|#|mailto:|tabler:)/.test(v)) return false;
  if (v.includes('Aquafarer') && !ALLOW_BRAND) return false;
  // Codes, acronyms and unit strings (`ISO 9001:2015`, `REACH & RoHS`, `15 PSI`).
  if (/^[A-Z0-9\s&/+,.'’()\-–—:°%]+$/.test(v)) return false;
  // Model numbers (`RIB680`, `SW260`).
  if (/^[A-Z]{2,}\d/.test(v)) return false;
  return true;
};

const isScalar = (v) => typeof v === 'string' && !v.includes('\n');

const ALLOW = ALLOW_FILE
  ? new Set(
      fs
        .readFileSync(ALLOW_FILE, 'utf8')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  : null;

/** `[[key, value], …]` for every string leaf, keyed by its YAML path. */
function walk(obj, seg = [], out = []) {
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => walk(v, [...seg, i], out));
    return out;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) walk(v, [...seg, k], out);
    return out;
  }
  if (isScalar(obj)) out.push({ seg, value: obj });
  return out;
}

const at = (obj, seg) => seg.reduce((cur, k) => (cur == null ? cur : cur[k]), obj);

/** Last non-index segment = the YAML key the value is written under. */
const keyOf = (seg) => {
  for (let i = seg.length - 1; i >= 0; i--) if (typeof seg[i] === 'string') return seg[i];
  return null;
};

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Match `key: value` (plain or quoted) on a single line. */
const lineRe = (key, value) =>
  new RegExp(
    `^(\\s*(?:-\\s+)?${esc(key)}:\\s*)(?:${esc(value)}|'${esc(value.replace(/'/g, "''"))}'|"${esc(
      value.replace(/"/g, '\\"')
    )}")\\s*$`,
    'gm'
  );

const langs = fs
  .readdirSync(PAGES, { withFileTypes: true })
  .filter((e) => e.isDirectory() && /^[a-z]{2}$/.test(e.name))
  .map((e) => e.name)
  .filter((l) => !ONLY || ONLY.includes(l));

async function main() {
  /** Every `EN ↔ locale` YAML pair: page YAMLs plus the per-locale site data files. */
  const pairs = [];
  for (const file of fs.readdirSync(PAGES).filter((f) => f.endsWith('.yaml'))) {
    const enPath = path.join(PAGES, file);
    for (const lang of langs) {
      const locPath = path.join(PAGES, lang, file);
      if (fs.existsSync(locPath)) pairs.push({ lang, enPath, locPath });
    }
  }
  for (const file of fs.readdirSync(SITE)) {
    const m = /^(.+)\.([a-z]{2})\.yaml$/.exec(file);
    if (!m || !langs.includes(m[2])) continue;
    const enPath = path.join(SITE, `${m[1]}.yaml`);
    if (!fs.existsSync(enPath)) continue;
    pairs.push({ lang: m[2], enPath, locPath: path.join(SITE, file) });
  }

  /** lang -> [{ file, key, value }] */
  const candidates = new Map();

  for (const { lang, enPath, locPath } of pairs) {
    let enDoc;
    let locDoc;
    try {
      enDoc = yaml.load(fs.readFileSync(enPath, 'utf8'));
      locDoc = yaml.load(fs.readFileSync(locPath, 'utf8'));
    } catch {
      continue;
    }
    if (!enDoc || !locDoc) continue;
    for (const leaf of walk(enDoc)) {
      const key = keyOf(leaf.seg);
      if (!key || NON_TEXT.has(key)) continue;
      if (!shouldLocalize(leaf.value)) continue;
      const loc = at(locDoc, leaf.seg);
      if (loc !== leaf.value) continue;
      const list = candidates.get(lang) ?? [];
      list.push({ file: locPath, key, value: leaf.value });
      candidates.set(lang, list);
    }
  }

  const distinct = new Set();
  for (const list of candidates.values()) for (const c of list) distinct.add(c.value);

  if (REPORT) {
    for (const lang of [...candidates.keys()].sort()) {
      const list = candidates.get(lang);
      const byValue = new Map();
      for (const c of list) if (!byValue.has(c.value)) byValue.set(c.value, c.file);
      console.log(`${lang}  ${byValue.size}`);
      for (const [v, f] of byValue) console.log(`    ${v}  \t${f.replace(/^.*src[\\/]data[\\/]/, '')}`);
    }
    console.log(`\nlangs=${candidates.size} distinct=${distinct.size}`);
    return;
  }

  const engine = createEngine({ cacheFile: CACHE, dryRun: DRY, log: (m) => console.log(m) });
  engine.load();
  if (!DRY) await engine.refreshSession();

  let touched = 0;
  let missed = 0;
  for (const lang of [...candidates.keys()].sort()) {
    const list = candidates.get(lang);
    const values = [...new Set(list.map((c) => c.value))];
    if (FORCE) for (const v of values) delete engine.cache[`${lang}::${v}`];
    const out = await engine.translateBatch(values, lang);
    const map = new Map(values.map((v, i) => [v, out[i] || v]));

    /** file -> [{ key, value, translated }] */
    const byFile = new Map();
    for (const c of list) {
      const translated = map.get(c.value);
      if (!translated || translated === c.value) continue;
      const bucket = byFile.get(c.file) ?? [];
      bucket.push({ key: c.key, value: c.value, translated });
      byFile.set(c.file, bucket);
    }

    let applied = 0;
    for (const [file, items] of byFile) {
      let src = fs.readFileSync(file, 'utf8');
      for (const item of items) {
        const re = lineRe(item.key, item.value);
        if (!re.test(src)) {
          missed++;
          continue;
        }
        re.lastIndex = 0;
        src = src.replace(re, (_, prefix) => `${prefix}${item.translated}`);
        applied++;
      }
      if (!DRY) fs.writeFileSync(file, src, 'utf8');
      touched++;
    }
    if (!DRY) engine.save();
    console.log(`  ${lang}: ${values.length} value(s), ${applied} line(s), ${byFile.size} file(s)`);
  }
  console.log(`files=${touched} missed=${missed} api=${engine.stats.apiCalls} cache=${engine.stats.cacheHits}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
