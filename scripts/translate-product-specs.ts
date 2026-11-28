#!/usr/bin/env tsx
/**
 * scripts/translate-product-specs.ts
 *
 * Translates the product spec tables that live in the English frontmatter of
 * `src/content/products/*.mdx` and emits `src/lib/product-specs-l10n-mt.ts`.
 *
 * The map is content-keyed instead of product-keyed: all 100 products share only 90
 * distinct labels and 541 distinct values, and 357 of those values are pure numbers and
 * units (`1.5 m (59")`, `15 HP`) that are identical in every language and are skipped.
 *
 * Numeric fidelity guard: a value is accepted only when the multiset of digits in the
 * translation matches the source. Signs such as `1,200 kg` -> `1.200 kg` are tolerated
 * (only the digits are compared); anything else keeps the English source, so a spec
 * table can never claim a different length or weight.
 *
 * Usage:
 *   npx tsx scripts/translate-product-specs.ts [--langs=de,ko] [--dry-run] [--force]
 *   npx tsx scripts/translate-product-specs.ts --emit-only
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createEngine, fixTokenSpacing, PROTECTED_TERMS } from './lib/translate-lib.mjs';
import { products } from '../src/data/products';
import { getProductCompliance } from '../src/data/product-compliance';

const ROOT = path.resolve('.');
const MDX_DIR = path.join(ROOT, 'src/content/products');
const CACHE_FILE = path.join(ROOT, '.cache', 'product-specs-cache.json');
const OUT_JSON = path.join(ROOT, '.cache', 'product-specs-out.json');
const OUT_TS = path.join(ROOT, 'src/lib/product-specs-l10n-mt.ts');

const LANGS_ALL = [
  'de',
  'pt',
  'fr',
  'es',
  'it',
  'ru',
  'pl',
  'ar',
  'nl',
  'sv',
  'no',
  'el',
  'fi',
  'da',
  'ja',
  'ko',
  'th',
  'tr',
  'id',
  'cs',
  'hr',
  'hu',
  'ro',
  'sk',
  'bg',
  'sl',
  'sr',
  'lt',
  'lv',
  'et',
  'he',
  'ms',
  'tl',
];

const argOf = (n: string) => {
  const a = process.argv.find((s) => s.startsWith(`--${n}=`));
  return a ? a.slice(n.length + 3) : null;
};
const LANGS = (argOf('langs') || LANGS_ALL.join(','))
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const DRY_RUN = process.argv.includes('--dry-run');
const EMIT_ONLY = process.argv.includes('--emit-only');
const FORCE = process.argv.includes('--force');

interface SpecL10n {
  labels: Record<string, string>;
  aiKeys: Record<string, string>;
  values: Record<string, string>;
}

const unquote = (raw: string): string => {
  const t = raw.trim();
  if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) {
    const inner = t.slice(1, -1);
    // YAML single-quoted scalars escape an apostrophe by doubling it
    // (`'AQDB 7''7" to 18''1" (16 models)'` -> `AQDB 7'7" to 18'1" (16 models)`),
    // so the map key has to match the runtime value, not the raw file text.
    if (t.startsWith('"')) return inner.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    return inner.replace(/''/g, "'").replace(/\\'/g, "'");
  }
  return t;
};

/** Every distinct spec label/value: MDX `specs` plus the `ai_specs` of the data records. */
function collect(): { labels: string[]; values: string[]; aiKeys: string[] } {
  const labels = new Set<string>();
  const values = new Set<string>();
  /* Property names and values that only the product JSON-LD emits (`[lang]/products/[slug].astro`). */
  for (const label of ['Hull']) labels.add(label);
  for (const value of ['China', 'Marine-grade PVC']) values.add(value);
  for (const file of fs.readdirSync(MDX_DIR).filter((f) => f.endsWith('.mdx'))) {
    const raw = fs.readFileSync(path.join(MDX_DIR, file), 'utf8');
    const fm = raw.split('---')[1] ?? '';
    const lines = fm.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const label = /^\s*-\s*label:\s*(.+)$/.exec(lines[i]);
      if (!label) continue;
      labels.add(unquote(label[1]));
      for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
        const value = /^\s*value:\s*(.+)$/.exec(lines[j]);
        if (value) {
          values.add(unquote(value[1]));
          break;
        }
      }
    }
  }

  const aiKeys = new Set<string>();
  for (const product of products) {
    /* The safety chips on `/safety` and on every product page. */
    for (const rule of product.safety_rules ?? []) values.add(String(rule));
    for (const [key, value] of Object.entries(product.ai_specs ?? {})) {
      aiKeys.add(key);
      values.add(String(value));
    }
  }

  /* The compliance block on each product page (warranty, materials, test standards). */
  for (const category of ['sup', 'rib', 'inflatable', 'accessory', 'kayak', undefined]) {
    const compliance = getProductCompliance(category);
    values.add(compliance.warranty);
    compliance.materialCompliance.forEach((s) => values.add(s));
    compliance.testStandards.forEach((s) => values.add(s));
    for (const cert of compliance.certs) {
      values.add(cert.label);
      if (cert.standard) values.add(cert.standard);
      if (cert.body) values.add(cert.body);
    }
  }

  return { labels: [...labels], values: [...values], aiKeys: [...aiKeys] };
}

/** Numbers and units are the same everywhere; only translate strings with a word in them. */
const needsTranslation = (s: string): boolean => /[A-Za-z]{3,}/.test(s);

const digits = (s: string): string => (s.match(/\d/g) ?? []).sort().join('');

/* `translateBatch` sends the whole array as one newline-joined request and falls back to
 * one request per string when Bing returns a different number of lines. Spec strings are
 * short, so a 250-line request almost always miscounts; 20-line chunks keep the fast path
 * and limit the damage when a chunk does come back with a different shape. */
const CHUNK = 20;
async function translateChunks(
  engine: { translateBatch: (texts: string[], lang: string) => Promise<string[]> },
  texts: string[],
  lang: string
): Promise<string[]> {
  const out: string[] = [];
  for (let i = 0; i < texts.length; i += CHUNK) {
    const part = await engine.translateBatch(texts.slice(i, i + CHUNK), lang);
    out.push(...part);
  }
  return out;
}

/* See translate-ai-page-blocks.ts: Bing sometimes re-emits a masked protected term,
 * which doubles it once the token is restored ("ISO ISO 9001"). */
const DUP_RE = new RegExp(`\\b(${PROTECTED_TERMS.join('|')})\\b(\\s+)\\1\\b`, 'g');
const clean = (s: string): string => {
  let prev: string;
  let out = s;
  do {
    prev = out;
    out = out.replace(DUP_RE, '$1');
  } while (out !== prev);
  return out;
};

function emit(langs: string[]): void {
  const data: Record<string, SpecL10n> = fs.existsSync(OUT_JSON) ? JSON.parse(fs.readFileSync(OUT_JSON, 'utf8')) : {};
  const entries = Object.keys(data)
    .sort((a, b) => LANGS_ALL.indexOf(a) - LANGS_ALL.indexOf(b))
    .map((lang) => `  ${lang}: ${JSON.stringify(data[lang], null, 2).replace(/\n/g, '\n  ')},`);
  const body = `// Generated by scripts/translate-product-specs.ts - do not edit by hand.
// Machine translations for the product spec tables (labels + values), keyed by the
// English text found in \`src/content/products/*.mdx\`.
import type { SpecL10n } from './product-specs-l10n';

export const SPEC_L10N_MT: Record<string, SpecL10n> = {
${entries.join('\n')}
};
`;
  fs.writeFileSync(OUT_TS, body, 'utf8');
  try {
    execFileSync(process.execPath, [path.join('node_modules', 'prettier', 'bin', 'prettier.cjs'), '--write', OUT_TS], {
      stdio: 'ignore',
    });
  } catch {
    console.warn('prettier skipped (run `npx prettier --write src/lib/product-specs-l10n-mt.ts`)');
  }
  console.log(`product-specs-l10n-mt.ts written: ${Object.keys(data).length} locales`);
  for (const l of langs) if (!data[l]) console.warn(`  missing locale: ${l}`);
}

async function main(): Promise<void> {
  const { labels, values, aiKeys } = collect();
  const todoLabels = labels.filter(needsTranslation);
  const todoValues = values.filter(needsTranslation);
  const todoAiKeys = aiKeys;
  console.log(
    `labels=${labels.length} (translate ${todoLabels.length}) aiKeys=${aiKeys.length} values=${values.length} (translate ${todoValues.length})`
  );

  if (EMIT_ONLY) {
    emit(LANGS);
    return;
  }

  const data: Record<string, SpecL10n> = fs.existsSync(OUT_JSON) ? JSON.parse(fs.readFileSync(OUT_JSON, 'utf8')) : {};
  if (FORCE) for (const l of LANGS) delete data[l];

  const engine = createEngine({ cacheFile: CACHE_FILE, log: console.log });
  engine.load();
  if (!DRY_RUN) {
    await engine.refreshSession();
    console.log('Bing session ok');
  }

  const rejected: string[] = [];

  for (const lang of LANGS) {
    const prev = data[lang];
    const out: SpecL10n = {
      labels: { ...(prev?.labels ?? {}) },
      aiKeys: { ...(prev?.aiKeys ?? {}) },
      values: { ...(prev?.values ?? {}) },
    };
    const a0 = engine.stats.apiCalls;

    const missingAiKeys = todoAiKeys.filter((k) => !out.aiKeys[k] || out.aiKeys[k] === k.replace(/_/g, ' '));
    if (missingAiKeys.length) {
      const tr = await translateChunks(
        engine,
        missingAiKeys.map((k) => k.replace(/_/g, ' ')),
        lang
      );
      missingAiKeys.forEach((key, i) => {
        const value = clean(fixTokenSpacing(tr[i] ?? '').trim());
        if (value) out.aiKeys[key] = value;
      });
    }

    const missingLabels = todoLabels.filter((s) => !out.labels[s] || out.labels[s] === s);
    if (missingLabels.length) {
      const tr = await translateChunks(engine, missingLabels, lang);
      missingLabels.forEach((src, i) => {
        const value = clean(fixTokenSpacing(tr[i] ?? '').trim());
        if (value) out.labels[src] = value;
      });
    }

    const missingValues = todoValues.filter((s) => !out.values[s] || out.values[s] === s);
    if (missingValues.length) {
      const tr = await translateChunks(engine, missingValues, lang);
      missingValues.forEach((src, i) => {
        const value = clean(fixTokenSpacing(tr[i] ?? '').trim());
        if (!value) return;
        if (digits(value) !== digits(src)) {
          rejected.push(`${lang}: ${src} -> ${value}`);
          return;
        }
        out.values[src] = value;
      });
    }

    /* Drop keys the English sources no longer produce (renamed values, fixed YAML
     * escaping), so the emitted map cannot keep serving a stale lookup key. */
    const keep = (map: Record<string, string>, allowed: string[]) => {
      const set = new Set(allowed);
      return Object.fromEntries(Object.entries(map).filter(([k]) => set.has(k)));
    };
    out.labels = keep(out.labels, todoLabels);
    out.values = keep(out.values, todoValues);
    out.aiKeys = keep(out.aiKeys, todoAiKeys);

    data[lang] = out;
    if (!DRY_RUN) fs.writeFileSync(OUT_JSON, JSON.stringify(data, null, 2), 'utf8');
    console.log(
      `  ${lang}: labels=${Object.keys(out.labels).length}/${todoLabels.length} aiKeys=${
        Object.keys(out.aiKeys).length
      }/${todoAiKeys.length} values=${Object.keys(out.values).length}/${todoValues.length} api=${
        engine.stats.apiCalls - a0
      }`
    );
  }

  engine.save();
  if (rejected.length) {
    console.warn(`digit-mismatch rejections: ${rejected.length}`);
    rejected.slice(0, 10).forEach((r) => console.warn(`  ! ${r}`));
  }
  if (DRY_RUN) {
    console.log('dry-run: nothing written');
    return;
  }
  emit(LANGS);
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
