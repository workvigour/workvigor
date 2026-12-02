// Post-build CI gates (audit item 20):
//   1. Every URL listed in the generated sitemaps must exist in dist/ as an
//      index.html (no 404/308 sources by construction).
//   2. Sitemap URLs must use trailing slashes consistently.
//   3. Forbidden paths (/brand/, /v2/) must not appear in sitemaps.
//   4. <title>/meta description length checks + mojibake scan on built HTML.
// Exit code 1 on any hard violation (build fails → deploy blocked).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const SITEMAPS = ['ai-sitemap.xml', 'knowledge-sitemap.xml', 'sitemap-products.xml'];
// generate-sitemaps 按语言分片输出 sitemap-entity-<locale>.xml，运行时发现
const ENTITY_SHARD_RE = /^sitemap-entity-[a-z]{2}\.xml$/;
const EXCLUDE_EXACT = new Set(['/brand/', '/v2/']);
const MOJIBAKE = /\uFFFD|u\{2014\}|镥|—\?/;

const errors = [];
const warnings = [];

function walk(dir, base, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.join(base, entry.name).replace(/\\/g, '/');
    if (entry.isDirectory()) walk(full, rel, out);
    else if (entry.name === 'index.html')
      out.push(rel.endsWith('index.html') ? rel.slice(0, -'index.html'.length) : rel);
  }
}

function listHtmlFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...listHtmlFiles(full));
    else if (entry.name.endsWith('.html')) results.push(full);
  }
  return results;
}

function main() {
  if (!existsSync(DIST)) {
    console.error('[validate-dist] dist/ not found — run after astro build');
    process.exit(1);
  }

  const pagesArr = [];
  walk(DIST, '', pagesArr);
  const pageSet = new Set(pagesArr.map((p) => (p.startsWith('/') ? p : '/' + p)));

  let locCount = 0;
  const entityShards = readdirSync(DIST)
    .filter((f) => ENTITY_SHARD_RE.test(f))
    .sort();
  if (entityShards.length === 0) {
    errors.push('no sitemap-entity-<locale>.xml shards in dist — generate-sitemaps failed?');
  }
  for (const sm of [...entityShards, ...SITEMAPS]) {
    const file = path.join(DIST, sm);
    if (!existsSync(file)) {
      errors.push(`sitemap missing in dist: ${sm}`);
      continue;
    }
    const xml = readFileSync(file, 'utf8');
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    locCount += locs.length;
    for (const loc of locs) {
      const urlPath = new URL(loc).pathname;
      if (!pageSet.has(urlPath)) errors.push(`dead sitemap URL (not in dist): ${loc}`);
      if (!urlPath.endsWith('/')) warnings.push(`missing trailing slash: ${loc}`);
      if (EXCLUDE_EXACT.has(urlPath)) errors.push(`forbidden path in sitemap: ${loc}`);
    }
  }

  // Title / description / mojibake scan on every built page.
  const htmlFiles = listHtmlFiles(DIST);
  let checked = 0;
  // Internal page links must end with a slash: Pages 308s every other spelling,
  // so each one is an extra request per click and per crawled page. The
  // normalize-internal-links stage rewrites them; anything left is a regression.
  let nonCanonical = 0;
  const nonCanonicalSamples = [];
  // A machine-translation pass once fused two image names with a caption, and the
  // result (`.../factory/design discussworkvigor-...webp`) shipped on 36 pages
  // because asset URLs live on assets.workvigor.com and so were never resolved.
  // A URL with raw whitespace is never intentional: fail on the spot.
  let spacedAsset = 0;
  const spacedAssetSamples = [];
  // The same bug also produced names that merely do not exist (`products/1.webp`,
  // a UUID that was never uploaded). Every `/images/...` and `/files/...` the site
  // emits must have a file in `public/`, because that tree is exactly what the
  // deploy uploads to R2 and what `r2-prune` treats as "still in use".
  let missingAsset = 0;
  const missingAssetSamples = [];
  const existsCache = new Map();
  const assetExists = (rel) => {
    let hit = existsCache.get(rel);
    if (hit === undefined) {
      hit = existsSync(path.join('public', rel));
      existsCache.set(rel, hit);
    }
    return hit;
  };
  // Only URL positions: attribute values (srcset is a comma-separated list), CSS
  // `url(...)`, and quoted JSON/JSON-LD strings. Keystatic preview pages also show
  // asset paths as *text* inside <textarea>/<span>, and those are not requests.
  const checkAsset = (url, rel) => {
    const pathname = url.replace(/^https?:\/\/assets\.workvigor\.com/, '').split(/[?#]/)[0];
    if (!/^\/(?:images|files)\//.test(pathname)) return;
    // `images/workvigor/categories/...` is a placeholder shown as text in the admin UI.
    if (pathname.includes('...')) return;
    if (assetExists(pathname.slice(1))) return;
    missingAsset++;
    if (missingAssetSamples.length < 5 && !missingAssetSamples.some((s) => s.startsWith(pathname.slice(1) + ' ')))
      missingAssetSamples.push(`${pathname.slice(1)} (${rel})`);
  };
  for (const file of htmlFiles) {
    const rel = file.slice(DIST.length).replace(/\\/g, '/');
    const html = readFileSync(file, 'utf8');
    checked++;
    for (const m of html.matchAll(/(?:src|href)="([^"]*\s[^"]*)"/g)) {
      const url = m[1].trim();
      if (!/^(?:https?:\/\/assets\.workvigor\.com\/|\/(?:images|files)\/)/.test(url)) continue;
      spacedAsset++;
      if (spacedAssetSamples.length < 5) spacedAssetSamples.push(`${rel} — ${url.slice(0, 110)}`);
    }
    for (const m of html.matchAll(/\s(?:src|href|content)="([^"]*)"/g)) checkAsset(m[1].trim(), rel);
    for (const m of html.matchAll(/\ssrcset="([^"]*)"/g)) {
      for (const part of m[1].split(',')) checkAsset(part.trim().split(/\s+/)[0], rel);
    }
    for (const m of html.matchAll(/url\((["']?)([^"')]+)\1\)/g)) checkAsset(m[2].trim(), rel);
    for (const m of html.matchAll(/"((?:https?:\/\/assets\.workvigor\.com)?\/(?:images|files)\/[^"\\\s]+)"/g))
      checkAsset(m[1], rel);
    for (const m of html.matchAll(/href="(\/[^"]*)"/g)) {
      const head = m[1].split('#')[0].split('?')[0];
      if (head === '/' || head.endsWith('/') || /\.[a-z0-9]{2,5}$/i.test(head)) continue;
      if (!pageSet.has(head + '/')) continue;
      nonCanonical++;
      if (nonCanonicalSamples.length < 5) nonCanonicalSamples.push(`${rel} → ${head}`);
    }
    const title = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim();
    const desc = /<meta\s+name="description"\s+content="([^"]*)"/i.exec(html)?.[1];
    // Title limit 110 (not 90): localized (RTL) product titles legitimately reach ~106 chars.
    if (title && title.length > 110) warnings.push(`title too long (${title.length}): ${rel} — ${title.slice(0, 60)}…`);
    if (desc) {
      if (desc.length > 190) warnings.push(`description too long (${desc.length}): ${rel}`);
      else if (desc.length < 50) warnings.push(`description too short (${desc.length}): ${rel}`);
    }
    if (title && MOJIBAKE.test(title)) errors.push(`mojibake in <title>: ${rel} — ${title.slice(0, 80)}`);
    if (desc && MOJIBAKE.test(desc)) errors.push(`mojibake in description: ${rel}`);
  }

  console.log(`[validate-dist] checked ${locCount} sitemap URLs (${SITEMAPS.length} sitemaps) + ${checked} pages`);
  if (nonCanonical) {
    errors.push(
      `non-canonical internal links (missing trailing slash): ${nonCanonical}` +
        (nonCanonicalSamples.length ? ` — e.g. ${nonCanonicalSamples.join(', ')}` : '')
    );
  }
  if (spacedAsset) {
    errors.push(
      `asset URLs containing whitespace: ${spacedAsset}` +
        (spacedAssetSamples.length ? ` — e.g. ${spacedAssetSamples.join(' | ')}` : '')
    );
  }
  if (missingAsset) {
    errors.push(
      `referenced asset files missing from public/: ${missingAsset}` +
        (missingAssetSamples.length ? ` — e.g. ${missingAssetSamples.join(' | ')}` : '')
    );
  }
  for (const w of warnings) console.log(`  ⚠ ${w}`);
  for (const e of errors) console.log(`  ✗ ${e}`);
  if (errors.length) {
    console.error(`[validate-dist] FAIL: ${errors.length} hard violations`);
    process.exit(1);
  }
  console.log(warnings.length ? `[validate-dist] PASS (${warnings.length} warnings)` : '[validate-dist] PASS');
}

main();
