/**
 * scripts/normalize-internal-links.mjs
 *
 * Cloudflare Pages serves every page from `dist/<path>/index.html` and answers
 * any other spelling of the same URL with a 308 to the slashed form. Internal
 * links that omit the slash therefore cost an extra round trip for every click
 * and every crawled page — in production that was ~42k extra requests/day,
 * mostly crawlers following non-canonical hrefs.
 *
 * `localizeHref()` / `getPermalink()` already emit canonical URLs for the
 * navigation and the generated route helpers, but page YAML, MDX bodies and
 * older one-off templates still hard-code `/contact`-style paths. This stage
 * canonicalises the rest of the built HTML: an internal href that resolves to a
 * real page directory gets its trailing slash. Files (`/rss.xml`), external
 * URLs, endpoints (`/api/*`), worker routes with no dist directory (`/news`)
 * and the root are left untouched, so the script is idempotent.
 *
 * Runs after `astro build` (and after `mirror-root-en.mjs`, so the /en/ mirrors
 * inherit the fix) and before `validate-dist.mjs`, which fails the build when a
 * non-canonical internal page link survives.
 *
 * Usage: node scripts/normalize-internal-links.mjs [--check]
 *   --check  do not write, exit 1 when any non-canonical link is found
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const CHECK = process.argv.includes('--check');

if (!fs.existsSync(DIST)) {
  console.error('[normalize-links] dist/ not found — run after astro build');
  process.exit(1);
}

const FILE_EXTENSION = /\.[a-z0-9]{2,5}$/i;
/** Endpoints: never pages, a trailing slash would change the route. */
const NON_PAGE_PATH = /^\/(?:api|cdn-cgi|_astro|_image|keystatic\/api)(?:\/|$)/;
const HREF = /href="(\/[^"]*)"/g;

/** Every `index.html` becomes the canonical `/dir/` form we rewrite towards. */
const pageDirs = new Set();
const htmlFiles = [];

const walk = (dir, rel) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const relPath = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      walk(full, relPath);
    } else if (entry.name.endsWith('.html')) {
      htmlFiles.push(full);
      if (entry.name === 'index.html') {
        // `about/index.html` -> `/about/`, root `index.html` -> `/`
        pageDirs.add(`/${relPath.slice(0, -'index.html'.length)}`);
      }
    }
  }
};
walk(DIST, '');

let filesChanged = 0;
let linksFixed = 0;
const targets = new Map();
const samples = [];
const sampledPages = new Set();

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const page = `/${path.relative(DIST, file).replace(/\\/g, '/')}`;
  let changed = false;

  const next = html.replace(HREF, (match, raw) => {
    const hashAt = raw.indexOf('#');
    const hash = hashAt === -1 ? '' : raw.slice(hashAt);
    const head = hashAt === -1 ? raw : raw.slice(0, hashAt);
    const queryAt = head.indexOf('?');
    const hrefPath = queryAt === -1 ? head : head.slice(0, queryAt);
    const query = queryAt === -1 ? '' : head.slice(queryAt);

    if (hrefPath === '/' || hrefPath.endsWith('/')) return match;
    if (FILE_EXTENSION.test(hrefPath) || NON_PAGE_PATH.test(hrefPath)) return match;
    if (!pageDirs.has(`${hrefPath}/`)) return match;

    changed = true;
    linksFixed++;
    targets.set(hrefPath, (targets.get(hrefPath) || 0) + 1);
    if (samples.length < 8 && !sampledPages.has(page)) {
      sampledPages.add(page);
      samples.push(`${hrefPath}  <- ${page}`);
    }
    return `href="${hrefPath}/${query}${hash}"`;
  });

  if (changed) {
    filesChanged++;
    if (!CHECK) fs.writeFileSync(file, next, 'utf8');
  }
}

const top = [...targets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);

if (linksFixed === 0) {
  console.log(`[normalize-links] OK — ${htmlFiles.length} pages, every internal page link is canonical`);
} else {
  console.log(
    `[normalize-links] ${CHECK ? 'FOUND' : 'fixed'} ${linksFixed} non-canonical internal links` +
      ` in ${filesChanged} of ${htmlFiles.length} pages (${targets.size} distinct targets)`
  );
  for (const [target, count] of top) console.log(`  ${String(count).padStart(7)}  ${target}`);
  if (targets.size > top.length) console.log(`  ... ${targets.size - top.length} more targets`);
  if (!CHECK) for (const sample of samples) console.log(`  e.g. ${sample}`);
}

if (CHECK && linksFixed > 0) process.exit(1);
