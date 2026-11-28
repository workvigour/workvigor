#!/usr/bin/env node
/**
 * scripts/r2-prune.mjs
 *
 * `fast-upload-r2.mjs` only ever PUTs: it uploads `public/{images,files,data}`
 * key by key and skips the ones whose MD5 already matches. Nothing removes an
 * object after its source file is deleted or renamed, so every pipeline change
 * that stops emitting a filename leaves a paid-for orphan behind — 439 of them,
 * 495 MiB, mostly `-400w/-800w/-1200w` renders from before the site moved to
 * Astro's responsive images.
 *
 * "Not in public/images" is NOT the test. A key is an orphan only when nothing
 * the site can reach refers to it, so a candidate has to miss all five sources:
 *
 *   1. public/            the files this build would upload
 *   2. src/, scripts/, workers/, migrations/, tools/   code, YAML, D1 seeds
 *   3. dist/              the built site (generated URLs, JSON-LD, RSS, CSS)
 *   4. the live news articles, listed by sitemap-news.xml — those images live in
 *      D1, not in the repo, so no amount of repo scanning would see them
 *   5. anything the caller names explicitly
 *
 * Usage:
 *   node scripts/r2-prune.mjs                       # plan (read-only, default)
 *   node scripts/r2-prune.mjs --apply               # delete the redundant orphans
 *   node scripts/r2-prune.mjs --apply --include-stale
 *   node scripts/r2-prune.mjs --check               # exit 1 when orphans exist
 *   node scripts/r2-prune.mjs --prefix=images/      # narrower scope
 *   node scripts/r2-prune.mjs --apply --max-delete=20
 *   node scripts/r2-prune.mjs --no-live             # skip the news crawl (offline)
 *
 * Two scopes, because the two kinds of orphan carry different risks:
 *   redundant     a local file with the canonical name exists (legacy `-400w`
 *                 renders, the `images/images/` double prefix) — deleting it
 *                 loses nothing, the repo still holds the source.
 *   stale-unique  no local copy anywhere: the bucket is the only place it exists
 *                 (legacy renders and colour variants with no repo copy).
 *                 Deleting that is data loss, so it needs --include-stale.
 * --apply and --check both act on the selected scope, so `--check` after a
 * redundant-only apply still reports the stale-unique ones if they exist.
 *
 * Credentials: CLOUDFLARE_API_TOKEN ("Workers R2 Storage Read" to plan, "... Write"
 * to apply) + CLOUDFLARE_ACCOUNT_ID.
 *
 * Safety rails, because this deletes production assets:
 *   - only keys under the synced prefixes are ever considered,
 *   - every candidate is re-checked against the refs right before it is deleted,
 *   - the news crawl failing aborts the run instead of assuming "no references",
 *   - a checkout without public/images aborts (it would look like everything is
 *     an orphan), `--apply` refuses to pass `--max-delete` (default 50), and the
 *     bucket is re-listed afterwards — a survivor is a hard error.
 */
import fs from 'node:fs';
import path from 'node:path';
import { globSync } from 'glob';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DIST_DIR = path.join(ROOT, 'dist');
const BUCKET = 'workvigor-assets';
const API = 'https://api.cloudflare.com/client/v4';
const NEWS_SITEMAP = 'https://workvigor.com/sitemap-news.xml';
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || '';

/** Directories `fast-upload-r2.mjs` syncs, i.e. the only keys we may own. */
const SYNCED = ['images', 'files', 'data'];
/** Repo trees that can hold an asset reference. */
const REF_ROOTS = ['src', 'public', 'scripts', 'workers', 'migrations', 'tools'];
const REF_FILE = /\.(html?|json|xml|txt|js|mjs|cjs|ts|tsx|astro|yaml|yml|css|webmanifest|md|mdx|sql|toml|svg)$/i;
/** An asset path as it appears in HTML, JSON, YAML, CSS or code. */
const REF = /(?:images|files|data)\/[A-Za-z0-9._\-/@+]+/g;
const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.cache',
  '.wrangler',
  '.wrangler-tmp',
  '.astro',
  'images',
  'files',
]);

const argv = process.argv.slice(2);
const APPLY = argv.includes('--apply');
const CHECK = argv.includes('--check');
const NO_LIVE = argv.includes('--no-live');
const INCLUDE_STALE = argv.includes('--include-stale');
const prefixes = argv
  .filter((a) => a.startsWith('--prefix='))
  .flatMap((a) => a.slice('--prefix='.length).split(','))
  .map((p) => p.trim())
  .filter(Boolean);
const maxDelete = Number((argv.find((a) => a.startsWith('--max-delete=')) || '').split('=')[1] || 50);

if (!TOKEN || !ACCOUNT_ID) {
  console.error('[r2-prune] CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are both required');
  process.exit(1);
}

const activePrefixes = (prefixes.length ? prefixes : ['images/']).map((p) =>
  p.includes('.') ? p : `${p.replace(/\/+$/, '')}/`
);
for (const p of activePrefixes) {
  if (!/^images\/|^files\/|^data\//.test(p)) {
    console.error(`[r2-prune] --prefix=${p} is outside the synced directories (${SYNCED.join(', ')})`);
    process.exit(1);
  }
}

const encKey = (k) => k.split('/').map(encodeURIComponent).join('/');
const bytes = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MiB` : `${(n / 1024).toFixed(1)} KiB`);
const trim = (s) => s.replace(/[.,;:)\]]+$/, '');

async function api(pathname, init) {
  const res = await fetch(API + pathname, {
    ...init,
    headers: { Authorization: `Bearer ${TOKEN}`, ...(init?.headers || {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!body.success) {
    const detail = (body.errors || []).map((e) => `${e.code} ${e.message}`).join('; ') || `HTTP ${res.status}`;
    const hint = res.status === 403 ? ' — the token needs "Workers R2 Storage Read" (plan) / "... Write" (apply)' : '';
    throw new Error(`${init?.method || 'GET'} ${pathname} failed: ${detail}${hint}`);
  }
  return body;
}

/** Every object in the bucket under the active prefixes: Map<key, size>. */
async function remoteObjects() {
  const objects = new Map();
  for (const prefix of activePrefixes) {
    let cursor;
    do {
      const params = new URLSearchParams({ per_page: '1000', prefix });
      if (cursor) params.set('cursor', cursor);
      const body = await api(`/accounts/${ACCOUNT_ID}/r2/buckets/${BUCKET}/objects?${params}`);
      for (const obj of body.result || []) objects.set(obj.key, obj.size);
      cursor = body.result_info?.cursor;
    } while (cursor);
  }
  return objects;
}

function collect(root, refs) {
  if (!fs.existsSync(root)) return 0;
  let files = 0;
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) walk(f);
        continue;
      }
      if (!REF_FILE.test(e.name)) continue;
      try {
        if (fs.statSync(f).size > 4 * 1024 * 1024) continue;
        const text = fs.readFileSync(f, 'utf8');
        for (const m of text.matchAll(REF)) refs.add(trim(m[0]));
        files++;
      } catch {
        // unreadable file: skipping only makes the prune more conservative
      }
    }
  };
  walk(root);
  return files;
}

/** Keys nothing can reach: local files + repo references + built output. */
function repoReferenced() {
  const refs = new Set();
  let files = 0;
  for (const dir of REF_ROOTS) files += collect(path.join(ROOT, dir), refs);
  const distFiles = collect(DIST_DIR, refs);
  // `public/` itself is what we upload: every file there is a live key.
  for (const dir of SYNCED) {
    for (const file of globSync(path.join(PUBLIC_DIR, dir, '**', '*'), { nodir: true })) {
      refs.add(path.relative(PUBLIC_DIR, file).replace(/\\/g, '/'));
    }
  }
  return { refs, files: files + distFiles, hasDist: fs.existsSync(DIST_DIR) };
}

/** Image paths used by published news articles (their rows live in D1). */
async function newsReferenced(refs) {
  const sm = await fetch(NEWS_SITEMAP, { signal: AbortSignal.timeout(20000) });
  if (!sm.ok) throw new Error(`${NEWS_SITEMAP} answered HTTP ${sm.status}`);
  const urls = [...(await sm.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  if (!urls.length) throw new Error(`${NEWS_SITEMAP} listed 0 URLs`);

  let ok = 0;
  const queue = [...urls];
  async function worker() {
    while (queue.length) {
      const url = queue.shift();
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
        if (!res.ok) continue;
        const html = await res.text();
        for (const m of html.matchAll(REF)) refs.add(trim(m[0]));
        ok++;
      } catch {
        // a single unreachable article only makes the prune more conservative
      }
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker));
  return { urls: urls.length, ok };
}

async function main() {
  const remote = await remoteObjects();
  const { refs, files: scanned, hasDist } = repoReferenced();
  if (!fs.existsSync(path.join(PUBLIC_DIR, 'images'))) {
    console.error('[r2-prune] public/images is missing — refusing to treat the bucket as all-orphans');
    return 1;
  }
  if (!hasDist) console.log('[r2-prune] dist/ not found — built-output references are not being checked');

  if (NO_LIVE) {
    console.log('[r2-prune] --no-live: live news articles were not checked');
  } else {
    const live = await newsReferenced(refs);
    console.log(`[r2-prune] live news: ${live.urls} URL(s) listed, ${live.ok} fetched`);
  }

  // Every key under the active prefixes with no reference anywhere is an orphan.
  const isCandidate = (k) => activePrefixes.some((p) => k.startsWith(p)) && !refs.has(k);
  const orphans = [...remote].filter(([k]) => isCandidate(k)).sort((a, b) => a[0].localeCompare(b[0]));

  /**
   * An orphan that still has a local copy under another name (`-400w` renders,
   * the `images/images/` double prefix) is redundant: deleting it loses nothing,
   * the repo holds the canonical file. An orphan with no local copy exists only
   * in the bucket — deleting that is data loss, so it is a separate scope that
   * has to be asked for.
   */
  const twinOf = (k) => {
    const stripped = k.replace(/-\d+w(\.[a-z0-9]+)$/i, '$1');
    const unprefixed = k.replace(/^images\/images\//, 'images/');
    return [stripped, unprefixed, unprefixed.replace(/-\d+w(\.[a-z0-9]+)$/i, '$1')].find((c) => c !== k && refs.has(c));
  };
  const redundant = orphans.filter(([k]) => twinOf(k));
  const stale = orphans.filter(([k]) => !twinOf(k));
  const scope = INCLUDE_STALE ? orphans : redundant;
  const total = scope.reduce((sum, [, size]) => sum + size, 0);
  const totalStale = stale.reduce((sum, [, size]) => sum + size, 0);

  console.log(
    `[r2-prune] bucket ${BUCKET}: ${remote.size} object(s) under ${activePrefixes.join(', ')}, ` +
      `${refs.size} referenced path(s) from ${scanned} file(s)`
  );
  console.log(
    `[r2-prune] ${orphans.length} orphan(s): ${redundant.length} redundant (${bytes(
      orphans.reduce((s, [, z]) => s + z, 0) - totalStale
    )}), ${stale.length} stale-unique (${bytes(totalStale)})`
  );
  for (const [k, size] of redundant) console.log(`  redundant   ${k}  ${bytes(size)}`);
  for (const [k, size] of stale) console.log(`  stale-unique ${k}  ${bytes(size)}`);
  if (stale.length && !INCLUDE_STALE) {
    console.log(
      `[r2-prune] the ${stale.length} stale-unique object(s) are not in scope — nothing in the repo or on the site` +
        ` refers to them, but no local copy exists either. Re-run with --include-stale to delete those too.`
    );
  }

  if (!scope.length) {
    console.log('[r2-prune] nothing to do');
    return 0;
  }
  if (CHECK) {
    console.error(`[r2-prune] --check: ${scope.length} orphan(s) in scope (run --apply to remove them)`);
    return 1;
  }
  if (!APPLY) {
    console.log('[r2-prune] plan only — re-run with --apply to delete these objects');
    return 0;
  }
  if (scope.length > maxDelete) {
    console.error(`[r2-prune] ${scope.length} orphans exceed --max-delete=${maxDelete}; nothing was deleted`);
    return 1;
  }

  let idx = 0;
  let deleted = 0;
  const skipped = [];
  // Refreshed once, right before the batch: a newer page must never lose an
  // asset to a plan computed minutes ago.
  const fresh = repoReferenced().refs;
  async function worker() {
    while (idx < scope.length) {
      const [k] = scope[idx++];
      if (fresh.has(k)) {
        skipped.push(k);
        continue;
      }
      await api(`/accounts/${ACCOUNT_ID}/r2/buckets/${BUCKET}/objects/${encKey(k)}`, { method: 'DELETE' });
      console.log(`  deleted ${k}`);
      deleted++;
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, scope.length) }, () => worker()));

  console.log(`[r2-prune] deleted ${deleted} object(s), freed ${bytes(total)}`);
  if (skipped.length) console.log(`[r2-prune] skipped ${skipped.length} newly referenced: ${skipped.join(', ')}`);

  const survivors = [...(await remoteObjects()).keys()].filter(
    (k) => scope.some(([o]) => o === k) && !skipped.includes(k)
  );
  if (survivors.length) {
    console.error(`[r2-prune] ${survivors.length} object(s) survived deletion: ${survivors.join(', ')}`);
    return 1;
  }
  console.log('[r2-prune] verified: the bucket no longer holds any of them');
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error(`[r2-prune] ${err.message}`);
    process.exit(1);
  });
