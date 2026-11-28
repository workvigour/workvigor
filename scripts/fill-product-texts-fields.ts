#!/usr/bin/env tsx
/**
 * scripts/fill-product-texts-fields.ts
 *
 * `translate-product-texts.mjs` only appends whole product entries that a language
 * block is missing. Several blocks exist but are incomplete:
 *
 *   - ko / ro / th / tr carry about half of the products with `name` + `desc` only
 *     (product TLDR, problem, comparison and FAQ then render in English)
 *   - a dozen graduated languages miss just `ai_faq` (and a couple of
 *     howItWorks/ai_comparison) on a handful of products
 *
 * This script walks every existing entry, translates only the fields that are
 * missing, and inserts them into `src/data/product-texts.ts` in place, so the diff
 * stays limited to the new fields. Hand-maintained PRODUCT_EXTRAS fields are never
 * duplicated, and `ai_specs` is left alone (technical identifiers/units).
 *
 * Usage:
 *   npx tsx scripts/fill-product-texts-fields.ts [--langs=ko,ro] [--dry-run]
 */
import fs from 'node:fs';
import path from 'node:path';
import { products } from '../src/data/products';
import { productTexts } from '../src/data/product-texts';
import { PRODUCT_EXTRAS } from '../src/lib/product-extras';

type Texts = Record<string, unknown>;

const TEXTS_PATH = path.resolve('src/data/product-texts.ts');
const CACHE_FILE = path.resolve('.cache/product-translate-cache.json');

const argOf = (n: string) => {
  const a = process.argv.find((s) => s.startsWith(`--${n}=`));
  return a ? a.slice(n.length + 3) : null;
};
const LANGS = (argOf('langs') || Object.keys(productTexts).join(','))
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const DRY_RUN = process.argv.includes('--dry-run');

/** Prose fields mirrored from `src/data/products.ts`; order matches the generator.
 *  `ai_specs` stays out on purpose: its keys/values are technical identifiers and
 *  units, and the hand-maintained PRODUCT_EXTRAS maps never translate it either. */
const FIELDS = [
  'desc',
  'definition',
  'problem',
  'howItWorks',
  'audience',
  'ai_use_cases',
  'ai_comparison',
  'ai_faq',
] as const;

const isEmpty = (v: unknown) =>
  v === undefined ||
  v === null ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === 'object' && !Array.isArray(v) && Object.keys(v as object).length === 0);

const handTexts = (lang: string, id: string) =>
  ((PRODUCT_EXTRAS[lang] as Record<string, Texts> | undefined)?.[id] ?? {}) as Texts;

const plan = LANGS.map((lang) => {
  const block = (productTexts[lang] ?? {}) as Record<string, Texts>;
  const jobs: Array<{ id: string; keys: string[]; src: Texts }> = [];
  for (const p of products) {
    const entry = block[p.id];
    if (!entry) continue; // whole entry missing -> translate-product-texts.mjs
    const hand = handTexts(lang, p.id);
    const keys = FIELDS.filter((f) => isEmpty(entry[f]) && isEmpty(hand[f]) && !isEmpty((p as unknown as Texts)[f]));
    if (!keys.length) continue;
    const src: Texts = {};
    for (const k of keys) src[k] = (p as unknown as Texts)[k];
    jobs.push({ id: p.id, keys: [...keys], src });
  }
  return { lang, jobs };
});

const pending = plan.filter((p) => p.jobs.length);
console.log(
  `gaps: ${pending.length} languages, ${pending.reduce((n, p) => n + p.jobs.length, 0)} products, ` +
    `${pending.reduce((n, p) => n + p.jobs.reduce((m, j) => m + j.keys.length, 0), 0)} fields`
);
for (const p of plan) console.log(`  ${p.lang}: ${p.jobs.length ? `${p.jobs.length} products` : 'complete'}`);
if (DRY_RUN || !pending.length) process.exit(0);

const { createEngine, translateObjectDeep } = await import('./lib/translate-lib.mjs');
const engine = createEngine({ cacheFile: CACHE_FILE, log: console.log });
engine.load();
await engine.refreshSession();
console.log('Bing session ok');

/** lang -> id -> missing fields (translated) */
const filled = new Map<string, Map<string, Texts>>();

for (const { lang, jobs } of pending) {
  const a0 = engine.stats.apiCalls;
  const out = (await translateObjectDeep(
    engine,
    jobs.map((j) => j.src),
    lang
  )) as Texts[];
  const perLang = new Map<string, Texts>();
  jobs.forEach((job, i) => {
    const values: Texts = {};
    for (const k of job.keys) {
      const v = out[i][k];
      if (!isEmpty(v)) values[k] = v;
    }
    if (Object.keys(values).length) perLang.set(job.id, values);
  });
  filled.set(lang, perLang);
  console.log(`  ${lang}: ${perLang.size} products api=${engine.stats.apiCalls - a0}`);
}
engine.save();

// ---- in-place text insertion -------------------------------------------------
const src = fs.readFileSync(TEXTS_PATH, 'utf8');

/* `src/data` is excluded from Prettier on purpose (see .prettierignore), so inserted
 * lines copy the style the generator already uses: single quotes, `\'` escapes. */
const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

function renderFields(values: Texts, indent = '      '): string[] {
  const out: string[] = [];
  for (const f of FIELDS) {
    const v = values[f];
    if (v === undefined) continue;
    if (typeof v === 'string') out.push(`${indent}${f}: ${q(v)},`);
    else if (Array.isArray(v)) {
      if (!v.length) continue;
      out.push(`${indent}${f}: [`);
      for (const item of v) {
        if (typeof item === 'string') out.push(`${indent}  ${q(item)},`);
        else if (item && typeof item === 'object') {
          const o = item as Record<string, string>;
          out.push(
            `${indent}  { ${Object.keys(o)
              .map((k) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : q(k)}: ${q(String(o[k]))}`)
              .join(', ')} },`
          );
        }
      }
      out.push(`${indent}],`);
    }
  }
  return out;
}

let inserted = 0;

/** Split an object literal body on top-level commas (string/bracket aware). */
function splitTop(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  let quote = '';
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quote) {
      cur += c;
      if (c === '\\') {
        cur += body[++i] ?? '';
        continue;
      }
      if (c === quote) quote = '';
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      quote = c;
      cur += c;
      continue;
    }
    if ('[{('.includes(c)) depth++;
    else if (']})'.includes(c)) depth--;
    if (c === ',' && depth === 0) {
      if (cur.trim()) parts.push(cur.trim());
      cur = '';
      continue;
    }
    cur += c;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

/** Index of the `{` that opens the `<id>: {` entry inside the `lang` block. */
function findEntryOpen(text: string, langStart: number, id: string): number {
  for (const key of [`'${id}'`, `"${id}"`, id]) {
    const idx = text.indexOf(`\n    ${key}: {`, langStart);
    if (idx !== -1) return idx + 4 + key.length + 3;
  }
  return -1;
}

/** Index of the `}` that closes the entry opened at `open`. */
function findEntryClose(text: string, open: number): number {
  let depth = 0;
  let quote = '';
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') {
        i++;
        continue;
      }
      if (c === quote) quote = '';
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      quote = c;
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

type Edit = { at: number; text: string; end?: number };
const edits: Edit[] = [];

for (const [lang, perLang] of filled) {
  const langStart = src.indexOf(`\n  ${lang}: {`);
  if (langStart === -1) {
    console.warn(`  ! lang block not found: ${lang}`);
    continue;
  }
  for (const [id, values] of perLang) {
    const open = findEntryOpen(src, langStart, id);
    if (open === -1) {
      console.warn(`  ! entry not found: ${lang}/${id}`);
      continue;
    }
    const close = findEntryClose(src, open);
    if (close === -1) {
      console.warn(`  ! entry close not found: ${lang}/${id}`);
      continue;
    }
    const inner = src.slice(open + 1, close);
    const lineStartOf = src.lastIndexOf('\n', open - 4) + 1;
    const indentWidth = (src.slice(lineStartOf).match(/^ */) ?? [''])[0].length;
    const pad = ' '.repeat(indentWidth);
    const fieldPad = ' '.repeat(indentWidth + 2);

    if (inner.includes('\n')) {
      // Multi-line entry: insert right before the line holding the closing brace.
      const lineStart = src.lastIndexOf('\n', close - 1) + 1;
      edits.push({
        at: lineStart,
        text: renderFields(values, fieldPad)
          .map((l) => `${l}\n`)
          .join(''),
      });
    } else {
      // Single-line entry (`'id': { name: ..., desc: ... },`) -> expand so the new
      // fields can be added without leaving a 300-char line behind.
      const body = inner.trim().replace(/^\{/, '').replace(/\}$/, '');
      const props = splitTop(body);
      const head = src.slice(lineStartOf, open + 1);
      const expanded = [
        head,
        ...props.map((p) => `${fieldPad}${p},`),
        ...renderFields(values, fieldPad),
        `${pad}},`,
      ].join('\n');
      const lineEnd = src.indexOf('\n', close);
      edits.push({ at: lineStartOf, text: expanded, end: lineEnd });
    }
    inserted++;
  }
}

// Apply from the end of the file so earlier offsets stay valid.
edits.sort((a, b) => b.at - a.at);
let out = src;
for (const e of edits) {
  const end = (e as Edit & { end?: number }).end ?? e.at;
  out = out.slice(0, e.at) + e.text + out.slice(end);
}
fs.writeFileSync(TEXTS_PATH, out, 'utf8');
console.log(`done: ${inserted} product entries extended`);
