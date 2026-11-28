#!/usr/bin/env tsx
/**
 * scripts/translate-page-strings.ts
 *
 * Translates the hard-coded page chrome in `src/lib/page-strings-l10n.ts` and emits
 * `src/lib/page-strings-l10n-mt.ts`. The keys are grouped per page, and a page is
 * translated as one batch so the 1:1 order of `translateBatch` is preserved.
 *
 * Usage:
 *   npx tsx scripts/translate-page-strings.ts [--langs=de,ko] [--dry-run] [--force]
 *   npx tsx scripts/translate-page-strings.ts --emit-only
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createEngine, fixTokenSpacing, PROTECTED_TERMS } from './lib/translate-lib.mjs';
import { localizeFacilityName } from './lib/facility-name.mjs';
import { PAGE_STRINGS_EN } from '../src/lib/page-strings-l10n';

const ROOT = path.resolve('.');
/**
 * One file per locale so several translator processes can run in parallel without
 * overwriting each other; `--emit-only` merges the whole directory.
 */
const OUT_DIR = path.join(ROOT, '.cache', 'page-strings-out');
const LEGACY_OUT = path.join(ROOT, '.cache', 'page-strings-out-legacy.json');
const OUT_TS = path.join(ROOT, 'src/lib/page-strings-l10n-mt.ts');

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

type Out = Record<string, Record<string, Record<string, string>>>;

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

/* Engine artefacts the values must never keep: `<translation>` wrappers, `<br>`,
 * pseudo-tags around technical terms (`<HIN/WIN>`, `<$USD>`) and HTML entities
 * (`&rarr;`). Astro escapes expression text, so a stored `&rarr;` renders as a
 * literal `&rarr;` instead of an arrow - the value has to carry the real glyph. */
const ENTITIES: Record<string, string> = {
  rarr: '→',
  larr: '←',
  uarr: '↑',
  darr: '↓',
  amp: '&',
  nbsp: ' ',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  times: '×',
  deg: '°',
};

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* A pseudo-tag whose inner text is a real term of the EN source is that term with
 * the brackets eaten by the engine; everything else is noise and gets dropped. */
const unwrapTag = (inner: string, en: string): string => {
  const token = inner.replace(/^\//, '').trim();
  if (!token) return ' ';
  const re = new RegExp(`(^|[^A-Za-z0-9])${escapeRe(token)}($|[^A-Za-z0-9])`);
  return re.test(en) ? token : ' ';
};

const dedupeWords = (s: string): string => {
  const words = s.split(' ');
  const out: string[] = [];
  for (const w of words) {
    const prev = out[out.length - 1];
    /* Only collapse a word that ends on a letter/digit: "kecepatan," and
     * "čamce," are list items, not an engine echo. */
    const eligible = /[\p{L}\p{N}]$/u.test(w);
    if (prev && eligible && w.length > 3 && prev.toLowerCase() === w.toLowerCase()) continue;
    out.push(w);
  }
  return out.join(' ');
};

const sanitizeValue = (value: string, en: string): string => {
  if (!value) return '';
  let out = value.replace(/<\/?translation>/gi, '');
  out = out.replace(/<br\s*\/?>/gi, ' ');
  out = out.replace(/<([^<>]{1,40})>/g, (_m, inner: string) => unwrapTag(inner, en));
  out = out.replace(/&([a-zA-Z]+);/g, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m);
  out = out.replace(/&#(\d+);/g, (m, code: string) => String.fromCodePoint(Number(code)));
  out = out.replace(/[ \t\r\n]+/g, ' ').trim();
  out = dedupeWords(out).trim();
  return out;
};

function readLang(lang: string): Record<string, Record<string, string>> | null {
  const f = path.join(OUT_DIR, `${lang}.json`);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  if (fs.existsSync(LEGACY_OUT)) {
    const legacy = JSON.parse(fs.readFileSync(LEGACY_OUT, 'utf8')) as Out;
    if (legacy[lang]) return legacy[lang];
  }
  return null;
}

function sanitizeLang(value: Record<string, Record<string, string>>): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const [pageId, group] of Object.entries(value)) {
    const src = PAGE_STRINGS_EN[pageId] ?? {};
    const next: Record<string, string> = {};
    for (const [key, raw] of Object.entries(group)) {
      const value2 = typeof raw === 'string' ? sanitizeValue(raw, src[key] ?? '') : raw;
      next[key] = value2 || src[key] || raw;
    }
    out[pageId] = next;
  }
  return out;
}

function writeLang(lang: string, value: Record<string, Record<string, string>>): void {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, `${lang}.json`), JSON.stringify(sanitizeLang(value), null, 2), 'utf8');
}

/**
 * The facility brand name is the one proper noun Bing keeps in English; rewrite it with
 * the localized form the `home.factory.tagline` key already ships for every locale.
 */
function localizeGroups(
  value: Record<string, Record<string, string>>,
  lang: string
): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const [pageId, group] of Object.entries(value)) {
    const next: Record<string, string> = {};
    for (const [key, text] of Object.entries(group)) next[key] = localizeFacilityName(text, lang, 'gen');
    out[pageId] = next;
  }
  return out;
}

function emit(langs: string[]): void {
  const data: Out = {};
  if (fs.existsSync(OUT_DIR)) {
    for (const f of fs.readdirSync(OUT_DIR)) {
      if (!f.endsWith('.json')) continue;
      const lang = f.replace(/\.json$/, '');
      const cleaned = sanitizeLang(JSON.parse(fs.readFileSync(path.join(OUT_DIR, f), 'utf8')));
      data[lang] = localizeGroups(cleaned, lang);
      /* Keep the per-locale cache clean too, so a later run does not re-emit the
       * `<translation>` / `&rarr;` artefacts it would read back from disk. */
      fs.writeFileSync(path.join(OUT_DIR, f), JSON.stringify(cleaned, null, 2), 'utf8');
    }
  } else if (fs.existsSync(LEGACY_OUT)) {
    const legacy = JSON.parse(fs.readFileSync(LEGACY_OUT, 'utf8')) as Out;
    for (const [lang, value] of Object.entries(legacy)) data[lang] = localizeGroups(sanitizeLang(value), lang);
  }
  const entries = Object.keys(data)
    .sort((a, b) => LANGS_ALL.indexOf(a) - LANGS_ALL.indexOf(b))
    .map((lang) => `  ${lang}: ${JSON.stringify(data[lang], null, 2).replace(/\n/g, '\n  ')},`);
  const body = `// Generated by scripts/translate-page-strings.ts - do not edit by hand.
// Machine translations for the hard-coded page chrome in \`page-strings-l10n.ts\`.
export const PAGE_STRINGS_MT: Record<string, Record<string, Record<string, string>>> = {
${entries.join('\n')}
};
`;
  fs.writeFileSync(OUT_TS, body, 'utf8');
  try {
    execFileSync(process.execPath, [path.join('node_modules', 'prettier', 'bin', 'prettier.cjs'), '--write', OUT_TS], {
      stdio: 'ignore',
    });
  } catch {
    console.warn('prettier skipped (run `npx prettier --write src/lib/page-strings-l10n-mt.ts`)');
  }
  console.log(`page-strings-l10n-mt.ts written: ${Object.keys(data).length} locales`);
  for (const l of langs) if (!data[l]) console.warn(`  missing locale: ${l}`);
}

async function main(): Promise<void> {
  if (EMIT_ONLY) {
    emit(LANGS);
    return;
  }

  /* One cache file per batch: parallel processes would otherwise overwrite each
   * other's cache with their own partial view. */
  const cacheFile = path.join(ROOT, '.cache', `page-strings-cache-${LANGS[0]}-${LANGS.length}.json`);
  const engine = createEngine({ cacheFile, log: console.log });
  engine.load();
  if (!DRY_RUN) {
    await engine.refreshSession();
    console.log('Bing session ok');
  }

  const pageIds = Object.keys(PAGE_STRINGS_EN);
  console.log(`pages=${pageIds.length} langs=${LANGS.length} cache=${engine.cacheSize}`);

  for (const lang of LANGS) {
    const out: Record<string, Record<string, string>> = FORCE ? {} : (readLang(lang) ?? {});
    const a0 = engine.stats.apiCalls;
    let todo = 0;
    for (const pageId of pageIds) {
      const src = PAGE_STRINGS_EN[pageId];
      const prev = out[pageId] ?? {};
      const keys = Object.keys(src).filter((k) => !prev[k] || prev[k] === src[k]);
      if (!keys.length) continue;
      const tr = await engine.translateBatch(
        keys.map((k) => src[k]),
        lang
      );
      const next: Record<string, string> = { ...prev };
      keys.forEach((k, i) => {
        const value = sanitizeValue(clean(fixTokenSpacing(tr[i] ?? '').trim()), src[k]);
        next[k] = value || src[k];
      });
      out[pageId] = next;
      todo += keys.length;
    }
    if (!DRY_RUN) writeLang(lang, out);
    console.log(`  ${lang}: ${todo} strings api=${engine.stats.apiCalls - a0}`);
  }

  engine.save();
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
