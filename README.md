# Workvigor — Astro 7 Multilingual Platform

Multilingual (34 languages) workwear catalog site for **Workvigor**, built on [Astro 7](https://astro.build) (Vite 8 / Rolldown, Rust compiler), pure static generation (`output: 'static'`), deployed to **Cloudflare Pages + 5 Workers**.

**Scale:** ~4,500 pages across 34 languages (EN root + `/en/` mirror + 33 localized trees), 107 products, 7 categories
**Domains:** `workvigor.com` (production), `assets.workvigor.com` (R2 asset storage)
**Repo:** `github.com/workvigour/workvigor` (branch `main`)

---

## 0. Quick Start — How to Understand This Site

| #   | Read this first        | What you learn                                                                     |
| --- | ---------------------- | ---------------------------------------------------------------------------------- |
| 1   | `AGENTS.md`            | Agent operating rules: build/check commands, iron rules, conventions               |
| 2   | `TECH.md`              | Chinese tech deep-dive: i18n system, product system, Workers, R2, common pitfalls  |
| 3   | `README.md` §1–6       | Architecture overview, tech stack, directory map, Workers, routing, build pipeline |
| 4   | `astro.config.ts`      | All routes, redirects (`LEGACY_REDIRECTS`), compressHTML, Vite plugins             |
| 5   | `src/config.yaml`      | Site-wide configuration (loaded as `astrowind:config` virtual module)              |
| 6   | `package.json` scripts | Every pipeline entry point (build, deploy, check, gates)                           |

**Where each piece of architecture lives:**

| Topic                                | Location                                                                                                          |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Routing & redirects                  | `astro.config.ts` (routes + `LEGACY_REDIRECTS` ×33 langs via `buildLocalizedRedirects`)                           |
| Locale detection / middleware        | `functions/_middleware.ts` (Pages Functions), `src/i18n/utils.ts`                                                 |
| Languages (34)                       | `src/i18n/config.ts`, `src/i18n/root-only.ts`                                                                     |
| Navigation (YAML-driven, 34 langs)   | `src/data/site/navigation.yaml`; editor at `src/pages/keystatic/navigation.astro`                                 |
| Site configuration                   | `src/config.yaml` (SITE/I18N/METADATA/APP_BLOG/UI/ANALYTICS) via `vendor/integration/`                            |
| Page content per language            | `src/data/pages/` (root = EN, `{lang}/` = locale) → build-time `src/i18n/generated/` → `src/i18n/page-content.ts` |
| Site-level YAML (`site-*` keys)      | `src/data/site/*.yaml` → build-time `src/i18n/generated/site-data.ts`                                             |
| UI translations                      | `src/i18n/generated/ui-all.ts` (auto-generated); runtime copy at `public/data/i18n-config.json`                   |
| Product data (SSOT)                  | `src/data/products.ts` (107 products) + `src/content/products/*.mdx` (107 MDX) — generated, see §7                |
| JSON-LD entity hub (single `@graph`) | `src/utils/schema-graph.ts` + `src/config/facts.json`                                                             |
| Workers (5)                          | `workers/{contact,ai,admin,news,automation}-worker/`; routes in each `wrangler.toml`                              |
| D1 migrations                        | `migrations/` (0000 init, 0002 rate_limit)                                                                        |
| CI/CD                                | `.github/workflows/{ci,deploy,seo-gate,ai-index}.yml` + manual `{r2-prune,cloudflare-www-redirect}.yml`           |
| Internal links & trailing slashes    | `src/i18n/routing.ts`, `scripts/normalize-internal-links.mjs` (dist rewrite)                                      |
| R2 asset prune                       | `scripts/r2-prune.mjs` + `.github/workflows/r2-prune.yml`                                                         |
| Static quality gates                 | `scripts/validate-dist.mjs`, `scripts/fold-untranslated-canonical.mjs`                                            |

---

## 1. Architecture Overview

```
Request → workvigor.com/{lang}/{path}
              ↓
    ┌──────────────────────┐
    │ Cloudflare CDN       │  ← Brotli/gzip, HTTP/3, WAF
    └──────────────────────┘
              ↓
    ┌──────────────────────┐
    │ Routes:              │
    │  workvigor.com/*    → Pages (static HTML via Cloudflare Pages)
    │  /api/contact*      → workvigor-contact
    │  /news*, /rss.xml   → workvigor-news (D1-backed news + RSS, 16 locales)
    │  /api/chat*, /ask*  → workvigor-ai
    │  /api/admin/*       → workvigor-admin
    │  /api/auth/*        → workvigor-admin (better-auth)
    │  /api/automation/*  → workvigor-automation (cron 0 2 * * * + manual trigger)
    └──────────────────────┘
              ↓
    ┌──────────────────────┐
    │ Pages Functions      │  ← _middleware.ts
    │  - Locale detection  │     (cookie → geo-ip → Accept-Language)
    │  - R2 asset redirect │     (/images/* → assets.workvigor.com)
    │  - Security headers  │
    └──────────────────────┘
              ↓
    ┌──────────────────────┐
    │ R2 Buckets:          │
    │  workvigor-assets   → Static images/files (assets.workvigor.com)
    │  workvigor-data     → SEO/GEO data, search index, inquiry attachments
    └──────────────────────┘
```

All pages are pre-rendered at build time (pure SSG, no SSR adapter). API Workers handle dynamic requests at the edge. All locale URLs use **path-based** format: `workvigor.com/fr/products`, `workvigor.com/de/faq`.

---

## 2. Tech Stack

| Layer           | Technology                                                                                    |
| --------------- | --------------------------------------------------------------------------------------------- |
| Framework       | Astro 7.3 (`output: 'static'`, Vite 8 / Rolldown)                                             |
| Styling         | Tailwind CSS v4 via `@tailwindcss/vite` plugin                                                |
| Icons           | tabler (via astro-icon)                                                                       |
| Fonts           | Inter Variable (fontsource)                                                                   |
| AI              | Workers AI (bge-m3 embeddings, llama-3.2-3b-instruct)                                         |
| Vector DB       | Cloudflare Vectorize (1024-dim cosine)                                                        |
| Admin CMS       | Keystatic (GitHub API-backed via admin-worker)                                                |
| Contact         | Resend email + Turnstile captcha (via contact-worker)                                         |
| Auth            | better-auth (Google OAuth, D1-backed sessions, Turnstile)                                     |
| Frontend Host   | Cloudflare Pages (Direct Upload, project `workvigor`)                                         |
| Backend Workers | 5 Workers: contact, ai, admin, automation, news                                               |
| Database        | Cloudflare D1 (`workvigor-db`: inquiry, news, rate_limit, auth)                               |
| Asset Storage   | Cloudflare R2 (workvigor-assets + workvigor-data)                                             |
| CI/CD           | GitHub Actions (ci.yml PR gate + deploy.yml on main + ai-index.yml post-deploy index rebuild) |
| SEO/GEO         | llms.txt (34 langs), entity.json, JSON-LD `@graph` hub, sitemaps, ai-corpus                   |
| MDX             | @astrojs/mdx                                                                                  |

---

## 3. Workers

### 3.1 contact-worker (`workvigor-contact`)

- **Route:** `workvigor.com/api/contact*` — JSON + multipart form parsing with validation
- Multipart file upload (max 20 MB, extension allow-list, magic-number sniffing) → R2 `inquiry-files/`
- Email validation + spam keyword filter; **honeypot** (`email_confirm`) returns HTTP 200 fake UUID
- **Cloudflare Turnstile** verification when `TURNSTILE_SECRET_KEY` is set
- **Rate limit:** 5 submissions / IP / hour via D1 `rate_limit` table (HTTP 429 + Retry-After)
- Submission stored in D1 `inquiry`; Resend email with `Reply-To` = submitter
- **Secrets:** `CONTACT_RESEND_API_KEY`, `CONTACT_EMAIL_TO`, `CONTACT_FROM_EMAIL`, `TURNSTILE_SECRET_KEY` (+ optional `CONTACT_FROM_NAME`, defaults to "Workvigor Contact")

### 3.2 ai-worker (`workvigor-ai`)

- **Routes:** `/api/chat*`, `/api/ask*`, `/api/search*`, `/api/embed*`, `/api/reindex*`, `/api/ai/*`
- RAG chat + product recommendation + vector search (Workers AI + Vectorize)
- Knowledge corpus: generated at build by `scripts/generate-ai-corpus.mjs` from `dist/` → `dist/ai-corpus/<locale>.json`
- Rate limits (R2 fixed windows), 6 h answer cache, daily embed budget, graceful keyword fallback when quota exhausted
- **Cron:** daily 03:00 UTC housekeeping + pending reindex resume; **Secret:** `REINDEX_TOKEN`

### 3.3 admin-worker (`workvigor-admin`)

- **Routes:** `workvigor.com/api/admin/*`, `/api/auth/*`
- **Auth:** better-auth with D1-backed sessions, Google OAuth + email/password, Turnstile, `ADMIN_EMAILS` role source of truth
- GitHub CRUD for the CMS (`list/read/create/update/delete/publish`); content edits target a `draft` branch
- Inquiries read/export (CSV formula-injection safe) + R2 attachment streaming
- **Vars:** `GITHUB_OWNER=workvigour`, `GITHUB_REPO=workvigor`, `BETTER_AUTH_URL`
- **Secrets:** `BETTER_AUTH_SECRET`, `GITHUB_TOKEN` (repo PAT fallback when no cookie token — set manually via `wrangler secret put`), `ADMIN_EMAILS`, `GOOGLE_CLIENT_ID/SECRET`, `TURNSTILE_SECRET_KEY`

### 3.4 news-worker (`workvigor-news`)

- **Routes:** `/{lang}/news*`, `/{lang}/rss.xml`, `/sitemap-news.xml`, `/llms/news*` (16 locales)
- Serves news, RSS, news sitemap and LLM markdown directly from D1 (no static news pages)
- Admin composes news at `/keystatic/news`; the 8 seed posts are upserted from `src/content/news/*.mdx` on **every** deploy by `scripts/seed-news.mjs` (`ON CONFLICT(slug) DO UPDATE` — admin-created posts with other slugs are preserved)

### 3.5 automation-worker (`workvigor-automation`)

- **Route:** `workvigor.com/api/automation/*` — **Cron:** daily `0 2 * * *`
- D1 cleanup (expired sessions + `rate_limit` rows), GEO pipeline (rules/score), IndexNow, task export
- **Optional secrets** (set manually via `wrangler secret put`; features self-disable when absent): `GSC_CLIENT_ID`, `GSC_CLIENT_SECRET`, `GSC_REFRESH_TOKEN`, `GSC_SITE_URL` (Google Search Console analytics), `INDEXNOW_KEY`, `CLEANUP_TOKEN`

### 3.6 Worker Constraints

All Workers must stay **under 3 MB** (uncompressed code + static assets). Load data from R2 at runtime; never bundle JSON into Worker code. Check with `npx wrangler deploy --dry-run`.

---

## 4. Build Pipeline

```
 1. scripts/generate-data-json.mjs           → i18n build data → src/i18n/generated/ (gitignored)
 2. scripts/_gen-uiall.cjs                   → UI strings (34 languages)
 3. scripts/_gen-pages.cjs                   → page content TS modules from YAML
 4. scripts/gen-icon-svgs.cjs                → icon SVGs
 5. scripts/generate-image-dimensions.mjs    → width/height for all images (CLS fix)
 6. astro build                              → static site to dist/ (~4.5k pages)
 7. scripts/version-asset-urls.mjs           → append ?v=<hash> to every R2 asset URL
 8. scripts/mirror-root-en.mjs               → mirror English root pages to /en/
 9. scripts/normalize-internal-links.mjs     → canonicalise every internal href in dist/
10. scripts/generate-fallback-redirects.mjs  → dist/_redirects (news + rss fallbacks)
11. scripts/generate-sitemaps.mjs            → per-locale sitemaps
12. scripts/validate-dist.mjs                → dist gate: links, assets, meta (hard-fails)
13. scripts/fold-untranslated-canonical.mjs  → untranslated non-EN pages → EN canonical
14. scripts/clean-public-assets.mjs          → drop dist/images + dist/files (served by R2)
15. scripts/generate-ai-corpus.mjs           → AI knowledge corpus → dist/ai-corpus/
```

**Gotcha:** `generate-data-json.mjs` silently skips a YAML file that fails to parse — a broken root YAML shows up as a stale generated module, not a build error. Validate YAML separately after hand edits; delete `src/i18n/generated/` before a full rebuild.

### CI/CD

| Workflow                           | Trigger        | Steps                                                                                                                                                |
| ---------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`                           | Pull requests  | npm ci → `npm run check` → `npm run build` → worker dry-run bundles                                                                                  |
| `deploy.yml`                       | Push to `main` | credential guard → npm ci → build → R2 upload → Pages deploy → D1 migrations + news seed → wrangler secret bulk → 5 worker deploys → CDN cache purge |
| `ai-index.yml`                     | Post-deploy    | Loops `POST /api/reindex` until done, smoke-tests `/api/ask`                                                                                         |
| `seo-gate.yml`                     | PR/push/cron   | Build-after SEO gate (`scripts/05_ci_gate.py`)                                                                                                       |
| `r2-prune.yml`                     | Manual         | R2 orphan prune (`plan` / `apply`)                                                                                                                   |
| `r2-connect-domain.yml`            | Manual         | Attach `assets.workvigor.com` to the R2 bucket (`plan` / `apply` / `verify`)                                                                         |
| `cloudflare-www-redirect.yml`      | Manual         | `www` → apex 301 ruleset                                                                                                                             |
| `cloudflare-email-obfuscation.yml` | Manual         | Zone Email Address Obfuscation toggle (`plan` / `apply` / `verify`, target `off`/`on`) — keeps contact emails plain text in the HTML                 |

### 4.0 One-time Cloudflare Provisioning Checklist

Fresh accounts hit three silent gaps during first bring-up (missing Pages project, unbound apex domain, unconnected R2 asset domain) — none of them fail the build, they only break the live site. Do the manual steps below **before** the first `deploy.yml` run with secrets enabled:

| #   | Step (dashboard)                                                                                                         | Automated?                                                  | Symptom when skipped                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 1   | R2 → create bucket `workvigor-assets`                                                                                    | Manual                                                      | R2 upload step fails                                                            |
| 2   | Attach custom domain `assets.workvigor.com` to R2 bucket `workvigor-assets`                                              | Workflow: run **`r2-connect-domain.yml`** with mode `apply` | `assets.workvigor.com` does not resolve → **every image on the site is broken** |
| 3   | D1 → create database `workvigor-db`, copy its UUID into the `CF_PROD_D1_ID` secret (§4.1)                                | Manual                                                      | Workers fail / D1 binding empty                                                 |
| 4   | Workers & Pages → project `workvigor` → Settings → Domains & routes → bind **`workvigor.com`** (and `www.workvigor.com`) | **Manual** — project itself is auto-created below           | `workvigor.com` does not serve the Pages project; `/api/*` routes never match   |
| 5   | R2 bucket `workvigor-data`                                                                                               | Auto (`deploy.yml` creates it before worker deploys)        | —                                                                               |
| 6   | Pages project `workvigor`                                                                                                | Auto (`deploy.yml` "Ensure Pages project exists")           | —                                                                               |
| 7   | Vectorize index `ai-index-v2` (1024-dim cosine)                                                                          | Auto (`deploy.yml` / `ai-index.yml`)                        | —                                                                               |

Serving chain for static assets: page HTML uses `/images/...` → Pages Functions middleware (`functions/_middleware.ts`) 301s to `assets.workvigor.com/...` (step 2) → R2 public custom domain. Steps 2 and 4 must land in the **account that owns the `workvigor.com` zone**. Do not trust the dashboard for step 2: during bring-up the R2 attach showed the custom domain as "Active" while the DNS record was never created, so `assets.workvigor.com` did not resolve and every image on the site was broken with no build failure — run **`r2-connect-domain.yml`** instead (attaches via the API, ensures the proxied CNAME, waits for SSL, probes the live URL). Step 4 (Pages domain binding) remains a dashboard-only step.

### 4.1 GitHub Repository Secrets

All secrets below must exist under **Settings → Secrets and variables → Actions**. `deploy.yml` skips its Cloudflare steps gracefully when a secret is missing; the build still succeeds but nothing is published.

**Required for deploy (`deploy.yml`):**

| Secret                  | Consumed as                                         | Notes                                                                     |
| ----------------------- | --------------------------------------------------- | ------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | wrangler env + R2 upload script                     | Cloudflare API token — permissions in §4.3                                |
| `CLOUDFLARE_ACCOUNT_ID` | wrangler env                                        | Cloudflare account ID (hex)                                               |
| `CLOUDFLARE_ZONE_ID`    | cache purge + www-redirect workflow                 | Zone ID of `workvigor.com`; unset ⇒ edge cache purge is skipped (warning) |
| `CF_PROD_D1_ID`         | sed-injected into all `wrangler.toml` + D1 commands | D1 database ID of `workvigor-db`                                          |
| `TURNSTILE_SITE_KEY`    | build env `PUBLIC_TURNSTILE_SITE_KEY`               | Turnstile sitekey (also used by `ci.yml` + `seo-gate.yml` builds)         |
| `TURNSTILE_SECRET_KEY`  | worker secret (contact + admin)                     | Turnstile secret key                                                      |
| `RESEND_API_KEY`        | worker secret `CONTACT_RESEND_API_KEY` (contact)    | Resend API key                                                            |
| `CONTACT_EMAIL_TO`      | worker secret (contact)                             | Notification inbox, comma-separated                                       |
| `CONTACT_FROM_EMAIL`    | worker secret (contact)                             | Verified Resend sender                                                    |
| `BETTER_AUTH_SECRET`    | worker secret (admin)                               | Session signing key (`openssl rand -base64 32`)                           |
| `ADMIN_EMAILS`          | worker secret (admin)                               | Comma-separated admin accounts (role source of truth)                     |
| `GOOGLE_CLIENT_ID`      | worker secret (admin)                               | Google OAuth client for admin login                                       |
| `GOOGLE_CLIENT_SECRET`  | worker secret (admin)                               | Google OAuth client secret                                                |
| `REINDEX_TOKEN`         | worker secret (ai) + `ai-index.yml`                 | Shared bearer token gating `POST /api/reindex`                            |

**Optional:**

| Secret                        | Used by                            | Notes                                                                                                                                                                                                                         |
| ----------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_RULES_TOKEN`      | `cloudflare-www-redirect.yml`      | Dedicated token with Single Redirects Edit + DNS Read; falls back to `CLOUDFLARE_API_TOKEN`                                                                                                                                   |
| `CLOUDFLARE_SETTINGS_TOKEN`   | `cloudflare-email-obfuscation.yml` | Dedicated token with Zone Settings Edit (+ Cache Purge); falls back to `CLOUDFLARE_API_TOKEN`                                                                                                                                 |
| `CONTACT_FROM_NAME`           | contact-worker                     | Sender display name; defaults to "Workvigor Contact". **Not synced by deploy** — set via `wrangler secret put` if needed                                                                                                      |
| `GITHUB_TOKEN` (admin-worker) | admin-worker GitHub CRUD           | Fine-grained PAT (contents r/w on `workvigour/workvigor`). **Not synced by deploy** — set via `wrangler secret put GITHUB_TOKEN -c workers/admin-worker/wrangler.toml`; used only as fallback when no cookie token is present |

### 4.2 Worker Runtime Secrets & Vars

Secrets are pushed by `deploy.yml` via one `wrangler secret bulk` per worker (empty values are filtered out). Anything **not** listed there must be set manually.

| Worker                 | Secrets (synced by deploy)                                                                               | Manual secrets                                                                                                            | Non-secret vars (`wrangler.toml`)                                                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `workvigor-contact`    | `CONTACT_RESEND_API_KEY`, `CONTACT_EMAIL_TO`, `CONTACT_FROM_EMAIL`, `TURNSTILE_SECRET_KEY`               | `CONTACT_FROM_NAME` (optional)                                                                                            | D1 `DB`, R2 `DATA_BUCKET`                                                                                               |
| `workvigor-admin`      | `BETTER_AUTH_SECRET`, `ADMIN_EMAILS`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TURNSTILE_SECRET_KEY` | `GITHUB_TOKEN` (optional fallback)                                                                                        | `GITHUB_OWNER=workvigour`, `GITHUB_REPO=workvigor`, `BETTER_AUTH_URL=https://workvigor.com`, D1 `DB`, R2 `DATA_BUCKET`  |
| `workvigor-ai`         | `REINDEX_TOKEN`                                                                                          | —                                                                                                                         | `SITE_ORIGIN`, `INDEX_LOCALES=en,de,es` (Workers Free vector budget), `AI`, `VECTORIZE` (ai-index-v2), R2 `DATA_BUCKET` |
| `workvigor-news`       | —                                                                                                        | —                                                                                                                         | D1 `DB`, R2 `DATA_BUCKET`                                                                                               |
| `workvigor-automation` | —                                                                                                        | `GSC_CLIENT_ID`, `GSC_CLIENT_SECRET`, `GSC_REFRESH_TOKEN`, `GSC_SITE_URL`, `INDEXNOW_KEY`, `CLEANUP_TOKEN` (all optional) | `INDEXNOW_HOST=workvigor.com`, `INDEXNOW_KEY_LOCATION`, D1 `DB`, R2 `DATA_BUCKET`                                       |

All five workers share the D1 database `workvigor-db` (ID injected from `CF_PROD_D1_ID` at deploy time) and the R2 bucket `workvigor-data`.

### 4.3 CLOUDFLARE_API_TOKEN Permissions

Create under **My Profile → API Tokens → Create Token (Custom)**. Zone Resources: _Include → Specific zone → workvigor.com_.

| Scope                  | Permission         | Level | Needed for                                                                                                                    |
| ---------------------- | ------------------ | ----- | ----------------------------------------------------------------------------------------------------------------------------- |
| Account                | Workers R2 Storage | Edit  | R2 upload + bucket CORS (`deploy.yml`), orphan list/delete (`r2-prune.yml`)                                                   |
| Account                | Cloudflare Pages   | Edit  | `wrangler pages deploy` (project `workvigor`)                                                                                 |
| Account                | Workers Scripts    | Edit  | Deploying the 5 Workers                                                                                                       |
| Account                | D1                 | Edit  | `wrangler d1 migrations apply` + `execute` (news seed)                                                                        |
| Account                | Vectorize          | Edit  | `wrangler vectorize create` / index ensure (`deploy.yml`, `ai-index.yml`)                                                     |
| Account                | Account Settings   | Read  | wrangler account resolution                                                                                                   |
| Zone (`workvigor.com`) | Workers Routes     | Edit  | Zone routes attached on Worker deploy                                                                                         |
| Zone (`workvigor.com`) | Cache Purge        | Purge | Edge cache purge after deploy (`/zones/{id}/purge_cache`)                                                                     |
| Zone (`workvigor.com`) | Zone               | Read  | Zone-ID resolution                                                                                                            |
| Zone (`workvigor.com`) | Single Redirects   | Edit  | **Optional** — only when `CLOUDFLARE_RULES_TOKEN` is unset and `cloudflare-www-redirect.yml` falls back to this token         |
| Zone (`workvigor.com`) | DNS                | Read  | **Optional** — `www` CNAME proxy check in `cloudflare-www-redirect.yml` (skipped without it)                                  |
| Zone (`workvigor.com`) | Zone Settings      | Edit  | **Optional** — only when `CLOUDFLARE_SETTINGS_TOKEN` is unset and `cloudflare-email-obfuscation.yml` falls back to this token |

`ci.yml` and `seo-gate.yml` never touch the Cloudflare API (build + dry-run bundles only). `r2-prune.yml` needs Workers R2 Storage only (plan = Read is enough, apply = Edit).

### 4.4 Other Configuration Parameters (non-secret)

| Item                     | Value / Source                                                                  |
| ------------------------ | ------------------------------------------------------------------------------- |
| Cloudflare Pages project | `workvigor` (Direct Upload, `dist/`)                                            |
| D1 database              | `workvigor-db` (migrations in `migrations/`)                                    |
| R2 buckets               | `workvigor-assets` (served at `assets.workvigor.com`), `workvigor-data`         |
| Vectorize index          | `ai-index-v2` — 1024-dim cosine, locales limited by `INDEX_LOCALES`             |
| Workers AI models        | `bge-m3` (embeddings), `llama-3.2-3b-instruct` (chat) via `AI` binding          |
| Resend                   | Domain `workvigor.com` verified; sender `CONTACT_FROM_EMAIL`                    |
| Cloudflare Turnstile     | Widget bound to `workvigor.com`                                                 |
| Google OAuth client      | Authorized origin `https://workvigor.com`, redirect `/api/auth/callback/google` |
| IndexNow key             | Host `workvigor.com`, key file at `INDEXNOW_KEY_LOCATION` (optional)            |

---

## 5. Multi-language Content Pipeline

- **Page YAML:** all page content lives in `src/data/pages/` — root files are English, `{lang}/` subdirectories are locale translations (34 languages).
- **Build-time generation:** `generate-data-json.mjs` converts the YAML into `src/i18n/generated/` modules (gitignored) consumed via `getPageContent(lang, page)` with English fallback.
- **Untranslated pages:** `fold-untranslated-canonical.mjs` folds a non-EN page with too little translated content to its EN canonical (noindex + canonical → EN) so no thin duplicates enter the index.
- **UI strings:** `public/data/i18n-config.json` → `_gen-uiall.cjs` → per-locale TS modules → `t(key, locale)`.
- **Brand names and technical terms are never translated.**

---

## 6. Admin Panel (Keystatic)

`/keystatic/*` + `/login` are static Astro pages that post to the admin-worker API for all GitHub file operations.

- **better-auth** (Google OAuth / email+password, D1 sessions, Turnstile on login); `ADMIN_EMAILS` controls the admin role
- GitHub PAT stored in a cookie (`/keystatic/github-token`); content edits target the `draft` branch, published via `/api/admin/publish`
- Editors: navigation, posts, products, pages, categories, branding, hero-images, faqs, seo, trust-badges, testimonials, news (D1), inquiries/submissions (D1), languages (34 locales), users, link-refactor, validate-links

---

## 7. Product System

- **Origin:** the catalog was scraped from the legacy Wix storefront. Raw scrape records live in `scripts/workvigor-scrape/` (`products.jsonl`, `categories.jsonl`, `sitemap-products.json`) — treat them as immutable provenance.
- **Generator:** `scripts/generate-workvigor-data.mjs` turns the scrape into:
  - `src/data/products.ts` — 107 product records (slug, name, category, price, desc, summary, images)
  - `src/content/products/*.mdx` — 107 product MDX files
  - `public/images/workvigor/products/{slug}-{n}.webp` — 398 images (renamed, not re-downloaded, on `--no-images` re-runs)
- **Normalization:** slugs, names, descriptions and image filenames are normalized to the **Workvigor** brand (`normalizeSlug`/`normalizeText` rewrite the Wix-era `WorkVigour`/`WorkStylePlus`/`work-style-plus` spellings; `rawSlug` in `catalog.json` preserves the old→new mapping).
- **Categories (7):** men, women, chefwear, medical-wear, flame-resistance, high-visibility, accessories.
- **Content images** (outside the product pipeline): `public/images/workvigor/guides/{slug}.webp` (14 page-hero images, referenced by page YAML `hero.image.src`) and `public/images/workvigor/news/{slug}.webp` (8 post images, referenced by `src/content/news/*.mdx` `image` frontmatter); uploaded to R2 by `fast-upload-r2.mjs`.
- Re-run after a re-scrape: `node scripts/scrape-workvigor.mjs` → `node scripts/generate-workvigor-data.mjs` → `npm run build`.

---

## 8. R2 Storage

| Bucket             | Purpose                                                 |
| ------------------ | ------------------------------------------------------- |
| `workvigor-assets` | Static images/files (served via `assets.workvigor.com`) |
| `workvigor-data`   | SEO/GEO data, search index, rules, inquiry attachments  |

- **Upload:** `npm run deploy:r2` (runs `scripts/fast-upload-r2.mjs`; PUT-only)
- **Orphan prune:** `scripts/r2-prune.mjs` (workflow `r2-prune.yml`, `mode: plan|apply`) — an object is an orphan only when nothing reachable refers to it (`public/`, repo, `dist/`, live news articles)
- **Repo rule:** keep every referenced asset under `public/images/…` — the repo tree is what the deploy syncs and what the prune treats as "in use"

---

## 9. Performance Notes

- Pure static deployment: every content page is pre-rendered HTML served from the Pages edge cache
- Only API/dynamic requests trigger Worker execution (zero cold start for static routes)
- Images served from `assets.workvigor.com` (separate subdomain, `?v=<hash>` cache busting)
- All Workers under 3 MB; data loaded from R2/D1 at runtime

---

_Built with [Astro](https://astro.build) v7 · Deployed on [Cloudflare Pages](https://pages.cloudflare.com)_
