# Workvigor — Agent Instructions

## Project Overview

**Workvigor** (workvigor.com) — a 34-language workwear / work-clothing e-commerce
catalog site with **107 products across 7 categories**, built with **Astro 7** +
**Tailwind CSS 4** on Vite 8 / Rolldown, pure static generation (`output: 'static'`),
deployed to **Cloudflare Pages + 5 Workers**. Product data originates from a Wix
storefront scrape (see `scripts/workvigor-scrape/` + `scripts/generate-workvigor-data.mjs`).

**Stack:** Astro 7.3 | Tailwind CSS 4.3 (`@tailwindcss/vite`) | TypeScript | MDX | Sharp | Vite 8
**Domains:** `workvigor.com` (site), `assets.workvigor.com` (R2 asset bucket)
**Repo:** `github.com/workvigour/workvigor` (branch `main`)

## Quick Reference

| Command           | Purpose                                      |
| ----------------- | -------------------------------------------- |
| `npm run dev`     | Start dev server at localhost:4321           |
| `npm run build`   | Full production build to `./dist/`           |
| `npm run preview` | Preview production build locally             |
| `npm run check`   | astro check + ESLint + Prettier + i18n check |
| `npm run fix`     | Auto-fix ESLint + Prettier issues            |

**Node.js requirement:** >= 22.12.0

**Astro 7 / Vite 8 notes:**

- `compressHTML: true` is set explicitly in `astro.config.ts`
- Rust compiler is strict: no top-level `return` in `.astro` frontmatter and no
  top-level `return` in inline `<script>` (wrap in an IIFE)
- `output: 'static'` — the site is pure SSG; API/dynamic requests are handled by
  the 5 zone-route Workers
- **Lockfile discipline (CI `npm ci` is strict):** the lockfile must resolve every
  `package.json` range to its latest available version. When a dependency publishes
  a new patch/minor, CI fails with `EUSAGE` — fix with `npm update`, verify
  `npm ci --dry-run`, then commit `package-lock.json`.

## Architecture

### Directory Structure

```
src/
  components/
    common/        # Shared: Image, Metadata, Analytics, ToggleTheme, BasicScripts
    ui/            # Primitives: Button, Headline, WidgetWrapper, ItemGrid
    widgets/       # Page sections: Hero, Features, Header, Footer
    blog/          # Blog: SinglePost, List, Pagination, Tags
    admin/         # Keystatic admin panel components
    legal/         # Legal page components
  content.config.ts    # Content Collections schema
  content/products/    # 107 product MDX files (workvigor-*.mdx)
  data/
    products.ts         # Product SSOT (107 records, generated)
    post/               # Blog posts (.md, .mdx)
    pages/              # Page YAML content (root = EN, {lang}/ = locale)
    site/               # Site-level YAML (categories, about, branding, navigation, seo, i18n-config.json ...)
  layouts/             # Layout.astro, PageLayout.astro
  pages/               # File-based routing; [lang]/ for localized pages
  pages/keystatic/     # Admin panel (CMS editor pages)
  lib/                 # github.ts, i18n-admin.ts, link-refactor.ts, ...
  i18n/                # Locale config, root-only paths, generated ui-all.ts
  config/facts.json    # Entity facts for the JSON-LD @graph hub (single source of truth)
  config.yaml          # Site configuration (loaded as virtual module)
vendor/integration/    # Custom Astro integration for config loading
workers/               # 5 Cloudflare Workers: contact, ai, admin, news, automation
migrations/            # D1 migrations
scripts/               # Build pipeline + gates + Workvigor data generator
tools/                 # i18n diagnostic tools
functions/             # Cloudflare Pages Functions middleware (locale + R2 asset redirect)
```

### Build Pipeline

`npm run build` runs (see `package.json`):

1. `generate-data-json.mjs` — parse page/site YAML → build-time modules in `src/i18n/generated/` (gitignored). **Warning:** a YAML file that fails to parse is silently skipped — a broken `en/about` YAML surfaces as a stale generated module, not a build error. Always validate YAML with `js-yaml` separately after hand edits, and delete `src/i18n/generated/` before a full rebuild.
2. `_gen-uiall.cjs` — UI strings (34 languages)
3. `_gen-pages.cjs` — page content TS modules
4. `gen-icon-svgs.cjs` — icon SVGs
5. `generate-image-dimensions.mjs` — width/height for all images (CLS fix)
6. `astro build` — static site to `dist/` (~4.5k pages)
7. `version-asset-urls.mjs` — append `?v=<hash>` to R2 asset URLs
8. `mirror-root-en.mjs` — mirror English root pages to `/en/`
9. `normalize-internal-links.mjs` — canonicalise every internal href in `dist/`
10. `generate-fallback-redirects.mjs` — `dist/_redirects` (news/rss fallbacks)
11. `fold-untranslated-canonical.mjs` — untranslated non-EN pages fold to their EN canonical (canonical → EN; page stays `index, follow`)
12. `generate-sitemaps.mjs` — per-locale sitemaps (excludes noindex, word-gate failures and non-self-canonical pages)
13. `validate-dist.mjs` — dist gate: links, assets, meta (hard-fails)
14. `clean-public-assets.mjs` — drop `dist/images` + `dist/files` (served by R2)
15. `generate-ai-corpus.mjs` — AI knowledge corpus → `dist/ai-corpus/`; also emits `dist/llms-full.txt` (unabridged EN content, served at `/llms-full.txt`)

### Product System

- **Source of truth:** `scripts/workvigor-scrape/` holds the raw Wix scrape
  (`products.jsonl`, `categories.jsonl`, `sitemap-products.json`) — never edit.
- **Generator:** `scripts/generate-workvigor-data.mjs` reads the scrape, normalizes
  slugs/names/descriptions to the Workvigor brand (`normalizeSlug`/`normalizeText`,
  retired Wix-era brand spellings are rewritten),
  renames already-downloaded images (`--no-images` re-run), and regenerates
  `src/data/products.ts` + the 107 MDX files + `public/images/workvigor/products/`.
- **Brand rule:** the brand is uniformly **Workvigor** (no retired brand variants)
  in all slugs, filenames, image names and content.
- Images live in `public/images/workvigor/products/` (`{slug}-{n}.webp`, 398 files);
  they are uploaded to R2 (`assets.workvigor.com`) by `fast-upload-r2.mjs`.
- Content images: `public/images/workvigor/guides/` (14 page-hero webp, one per
  guide/team page) and `public/images/workvigor/news/` (8 post webp, referenced by
  the `image` frontmatter in `src/content/news/*.mdx`); same R2 upload path.
- **Structured fields (Wave 2):** the generator derives, from scrape text only —
  never invented — `productType` (38-rule ordered match), `gender`
  (women/men/unisex), `protection` (slug list, e.g. `flame-resistant`), `hazards`,
  `industries` (only the 9 existing industry-page slugs), `fabric`, `keyFeatures`.
  These land in products.ts records, MDX frontmatter and MDX `specs` rows.
- **Category slugs are hyphen form** (`flame-resistance`, `high-visibility`,
  `medical-wear`) everywhere: MDX frontmatter, products.ts, sitemap, URLs.
- **Shared taxonomy:** `src/utils/categories.ts` (no astro imports — safe to
  `esbuild`-eval) exports `PRODUCT_CATEGORY_LABELS`, `INDUSTRY_LABELS`,
  `HAZARD_LABELS`, `PROTECTION_LABELS`; `src/utils/products.ts` re-exports the
  category labels. UI code must use these, not hand-written label copies.
- **Drift gate:** `scripts/validate-product-data.mjs` (runs in `npm run build`
  before astro build + in `check:astro`) re-derives products.ts via esbuild and
  cross-checks it against the MDX frontmatter (11 shared fields, slug sets,
  taxonomy slugs, category labels, image files, U+FFFD). It hard-fails on drift.
- **Safety Evidence Registry (Wave 3):** `src/data/safety-evidence.yaml` registers
  every safety/compliance claim published on the site (20 products / 41 claims,
  status `supplier_claimed` with `pending` review — sourced from the original
  storefront scrape; `verified` requires certificates on file, `restricted`
  claims must not be published).
- **Claims gate:** `scripts/validate-safety-claims.mjs` scans products.ts +
  product MDX for regulated claim patterns (CAT ratings, NFPA/ASTM/ANSI/OSHA,
  arc rating, ATPV, cal/cm², certification/compliance wording) and hard-fails
  on any claim not matched in the registry. Runs in `npm run build` (after
  validate-product-data) and `check:astro`. New safety claims go into the
  registry first (`--init` regenerates the skeleton).
- **Guide page safety blocks (Wave 3):** `GuidePage.astro` renders `faq`
  (accordion + FAQPage JSON-LD), `safety_disclaimer`
  (`data-ai-block="safety-disclaimer"`) and passes through `review` metadata
  from the page YAML. Hazard guide YAMLs set all three; product templates
  include a PPE disclaimer via the `safety-disclaimer` data-ai-block.
- **Product facets:** `src/components/widgets/ProductFacets.astro` adds client-side
  5-facet filtering (category/gender/type/protection/hazard) to `/products/`;
  it is progressive enhancement only — no new URLs, so no sitemap/robots impact.

### JSON-LD Entity Hub

- **`src/utils/schema-graph.ts`** — `buildGraph(extra?)` outputs a single `@graph`
  (Organization+ManufacturingBusiness dual-type `@id` hub + WebSite + Brand +
  Person(founder)), all fields rendered from `src/config/facts.json`.
- Entity facts (single source of truth, do not hardcode elsewhere): Workvigor,
  legal name VATRAD GROUP CO., LTD, founded 2003, info@workvigor.com,
  +1-279-213-1111, 5067 Saddleback St, Montclair, CA 91763.
- No page may inline a new Organization/Brand/WebSite/Person declaration; entity
  identity always goes through `buildGraph()` or the Layout global blocks.

### Workers (5)

| Worker                 | Route                                                                                  | Role                                                                            |
| ---------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `workvigor-contact`    | `/api/contact*`                                                                        | Contact form: D1 insert, Turnstile, honeypot, rate limit (5/IP/h), Resend email |
| `workvigor-ai`         | `/api/chat*`, `/api/ask*`, `/api/search*`, `/api/embed*`, `/api/reindex*`, `/api/ai/*` | RAG chat + vector search (Workers AI + Vectorize)                               |
| `workvigor-admin`      | `/api/admin/*`, `/api/auth/*`                                                          | better-auth (Google OAuth, D1 sessions) + GitHub CRUD + inquiries               |
| `workvigor-news`       | `/{lang}/news*`, `/{lang}/rss.xml`, `/sitemap-news.xml`, `/llms/news*` (16 locales)    | D1-backed news + RSS                                                            |
| `workvigor-automation` | `/api/automation/*`                                                                    | Daily cron: D1 cleanup, IndexNow, GEO pipeline                                  |

All Workers must stay under 3 MB (Cloudflare limit): load data from R2 at runtime,
never bundle JSON into Worker code.

### Admin Panel (Keystatic)

`/keystatic/*` + `/login` are static Astro pages that call the admin-worker API for
all GitHub file operations (content edits target a `draft` branch, published via
`/api/admin/publish`). GitHub repo defaults: `workvigour/workvigor`
(`src/lib/github.ts` + `workers/admin-worker`). Editors: navigation, posts,
products, pages, categories, branding, hero-images, faqs, seo, trust-badges,
testimonials, news (D1), submissions/inquiries (D1), languages (34), link-refactor,
validate-links, users, github-token.

## Iron Rules

1. **Encoding:** zero `\uFFFD` (mojibake) in any source file. Write YAML as UTF-8
   without BOM. After editing, run a `\uFFFD` scan over `src/`.
2. **YAML:** unquoted scalars containing `:` break the parser silently (see build
   pipeline step 1). Quote risky values; validate with `js-yaml` after hand edits.
3. **Trailing slashes:** every internal link must already be canonical
   (`/path/`); `validate-dist.mjs` fails the build on a surviving non-canonical href.
4. **Asset URLs:** `images/`/`files/` requests must have a matching file in
   `public/` — `validate-dist.mjs` hard-fails otherwise. A new image must land in
   `public/images/…` before pages reference it.
5. **Brand:** Workvigor only. Never reintroduce any retired brand spelling
   (Wix-era or earlier) in content, slugs, filenames or image paths.
6. **Do not bundle** large data into Workers; use R2/D1.
7. **`src/i18n/generated/` and `public/sitemap-*.xml` are build products**
   (gitignored) — never hand-edit; delete and rebuild instead.

## Verification Checklist

After changes, always verify:

1. `npm run build` succeeds (validate-product-data PASS + validate-safety-claims
   PASS + validate-dist PASS in the output)
2. `npm run check` passes (astro check + ESLint + Prettier + i18n check)
3. dist scan: zero occurrences of retired brand spellings
4. If product data changed: `node scripts/generate-workvigor-data.mjs --no-images`
   first, then build (regenerates products.ts + MDX + image renames consistently;
   validate-product-data then guards against products.ts/MDX drift)
5. Commit with `git -c user.name=dev -c user.email=dev@workvigor.local commit`
