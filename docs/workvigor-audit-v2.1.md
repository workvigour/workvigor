# Workvigor Site Audit v2.1 — Phase 1 (Read-Only)

- **Date:** 2026-12-01
- **Baseline commit:** `5c75bfb` (main, post Batch 2d)
- **Scope:** Full repository + built `dist/` (5,578 pages, 34 locales). No production changes made.
- **Method:** Three parallel read-only audit tracks (product data architecture; technical SEO + GEO infrastructure; content depth + conversion paths), synthesized against the 8-phase optimization plan (docx, 2026-11-30 edition).
- **Status:** Awaiting approval before Phase 2.

---

## 0. Executive Summary

The foundations are strong: a rigorous build-gate chain (validate-dist → CI gate with blocking/warn tiers), a coherent custom i18n pipeline (34 locales, EN source, canonical folding), a real RFQ backend (D1 + Resend + Turnstile + rate limiting), full AI-crawler opt-in, and a genuine (if under-locale'd) Vectorize RAG pipeline. Image integrity is perfect (398/398, zero orphans).

However, Phase 1 uncovered **three issues more severe than the docx plan anticipated**:

1. **False FR safety claims on live product pages.** 7–8 non-FR garments (sun hoodie, fleece hoodies, winter jacket WMJ4, coverall WMC1, etc.) sit in the Flame Resistance category and inherit the FAQ "Yes. This style is part of the Workvigor flame resistant line, built with FR fabrics" — an unsupported safety claim. A 100%-acrylic sports glove (GL1016) and cut-resistant gloves are also in FR.
2. **The RFQ form silently drops its B2B qualifiers.** `contact-worker` never parses `orderVolume`, `customization`, or `productInterest`; D1 hardcodes `quantity: 'unsure'`, `businessType: 'other'`. The three most valuable enterprise fields never reach sales.
3. **33 dead hreflang targets** on `/customer-support/` and `/shipping-returns/` (no `[lang]` routes exist) — hreflang clusters that point at 404s.

The docx plan's core diagnoses are confirmed and now precisely located: product data has no structured safety/fabric/size/SKU fields; compliance layer is empty (`certs: []` everywhere); Solutions pages are thin (~450 words) and their "Request a quote" CTAs land on `/contact/` instead of `/request-a-quote/` (hardcoded in `GuidePage.astro:142`); and localized homepages are EN-titled, EN-JSON-LD, canonical-folded to `/`.

**Scores (docx 10-point scale, revised):** Brand 8.5 · Structure 8.5 · SEO foundations 7 → **6.5** (hreflang/sitemap defects) · GEO/AI 7 · Enterprise conversion 7.5 → **7** (dropped RFQ fields) · Content authority 6.5 · **Product data integrity: 5** (new dimension — misclassification + false claims).

---

## 1. Product Data Architecture (Phase 2 target)

### 1.1 Pipeline

- Source: Wix scrape (`scripts/workvigor-scrape/products.jsonl`, 107 records) → `scripts/generate-workvigor-data.mjs` → **two parallel artifacts**: `src/data/products.ts` (3,032 lines, 107 records, enrichment/FAQ/JSON-LD data) and `src/content/products/*.mdx` (107 files, what Astro renders).
- **Dual-source drift risk:** Keystatic edits MDX only; `products.ts` silently diverges. Page matches by `id === slug` with no validation. Same product carries category/price in both artifacts.
- Category labels defined in **six places** that must stay in sync: `categories.yaml`, `src/utils/products.ts:6-14`, generator lines 75-83, `content.config.ts:321-323`, `CATEGORY_COPY` in `[category].astro:37-84`, breadcrumb URLs.

### 1.2 Misclassification register (confirmed + new)

Root cause: `assignCategory()` (generator lines 94-106) uses Wix-collection-page membership + regex priority order; **default fallback is `accessories`**.

| Product                                                                                                       | Current category | Should be          | Why                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| comfort-knit-t-shirt                                                                                          | accessories      | flame-resistance   | FR blend (69/25/6 polyoxadiazole), description says "Flame resistant" — fell through to default                                     |
| high-performance-tactical-polo                                                                                | accessories      | men                | lived in `copy-of-men`/`copy-of-polos`, not consulted → default                                                                     |
| short-sleeve-basic-work-shirt                                                                                 | accessories      | men                | same default-fallback                                                                                                               |
| workvigor-men-s-fr-overall-with-reflective-trim                                                               | high-visibility  | flame-resistance   | CAT 2 FR; `reflective` regex outranks FR check                                                                                      |
| gl1016 (acrylic sports gloves)                                                                                | flame-resistance | accessories/gloves | zero FR properties                                                                                                                  |
| cut-resistant-gloves                                                                                          | flame-resistance | accessories/gloves | cut-resistant ≠ FR                                                                                                                  |
| workvigor-molten-metal-enhanced-visibility-work-coat                                                          | high-visibility  | flame-resistance   | molten-metal FR coat, CAT 2 in text                                                                                                 |
| FR lab coats ×5 (fr-lab-coat, *-knit-cuffs ×2, fr-cp-lab-coat, fr-cp-disposable-overall)                      | medical-wear     | flame-resistance   | CAT 1 / NFPA 2112 safety garments; medical set checked before FR                                                                    |
| WMJ4 wind jacket, WWH1 sun hoodie, WWH2/WWH3 work hoodies, WWLS1/WWLS2 shirts, hoodie-and-vest, coverall WMC1 | flame-resistance | men/women          | on Wix "chemical-splash" page; **no FR claims in any description**                                                                  |
| workvigor-4-pcs-hospital-bed-sheets-set                                                                       | medical-wear     | (review)           | bed sheets, not a garment                                                                                                           |
| workstyle-shop-apron                                                                                          | chefwear         | (review)           | "Shop Apron", denim                                                                                                                 |
| Taxonomy inconsistencies                                                                                      | —                | —                  | socks gendered (men/women) vs hats/beanies → accessories; bandana → FR vs neckerchief → chefwear; `men-hats-*` slugs in accessories |

### 1.3 Missing structured data (all 107 products)

Sizes, colors, fabric composition, care instructions, size charts, SKU (scraped then dropped by generator), MOQ, lead time, safety certifications. `product-compliance.ts` has `certs: []` for every category; `testStandards` are marketing one-liners. The scrape's `optionsText` was captured but never propagated. **FAQ claims per-product size charts exist — they don't** (`faqs.yaml:29`).

### 1.4 Data quality (medium)

- Bare-SKU names GL1013–GL1016; ~15 products lack "Workvigor" prefix or use lowercase names.
- Typos: "WWH1s the ultimate base layer", "100% % Polyester", "compfortable", "Cap& Trucker Hat".
- Style-code collisions: WMP1 (pants + pullover), WWP1 (pants + pullover); slug truncation `…-top-and-pan`.
- All 107 MDX share `publishDate: 2026-11-28`; featured 8 = first 8 in scrape order (not curated).
- Beanies sale price ($11.25) silently dropped for $15.00.

### 1.5 Product JSON-LD defects

- `offers.url = /request-quotation/` and `potentialAction.target = /products/{slug}/request-quotation` — **routes that don't exist** (actual: `/request-a-quote/`).
- `additionalProperty` duplicates every spec twice (ai_specs + MDX specs, different casing).
- `sku` always undefined.

---

## 2. Technical SEO

### 2.1 Critical

| #   | Issue                                                                                                                                                                                                                                                               | Location                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| T1  | **33 dead hreflang targets** on `/customer-support/` and `/shipping-returns/` (35-tag clusters, no `[lang]` routes). Layout never checks localized page existence.                                                                                                  | `Layout.astro:111-127`                          |
| T2  | **Sitemap contains non-self-canonical URLs** — sitemaps generated (step 11) before fold (step 13); filter never checks canonical. E.g. `/fr/women/` in sitemap with canonical → `/women/`.                                                                          | `generate-sitemaps.mjs:160-182`, build order    |
| T3  | **All 34 localized homepages: hardcoded EN title/description** (`[lang]/index.astro:172-175`), EN JSON-LD (`buildGraph()` never passed `lang`), canonical-folded to `/`. Locale homepages are EN duplicates in the wild.                                            | `[lang]/index.astro`, `schema-graph.ts:270-311` |
| T4  | **3 core EN category pages excluded from every sitemap** by the 400-word gate while rendering `index,follow`: `/women/` (386 words), `/chefwear/` (379), `/high-visibility/` (260). Also missing from `ai-sitemap.xml`'s own intended 13 sections (only 9 survive). | `generate-sitemaps.mjs:74-84,238-252`           |

### 2.2 High / Medium

- Dual Organization JSON-LD systems: `schema-graph.ts buildGraph()` (homepages, stable @ids) vs `Layout.astro:129-222` global block (every other page, different property set) — violates the repo's own AGENTS.md entity rule.
- `AGENTS.md` says fold adds noindex — it does not (doc/code mismatch; folded pages keep `index,follow` + cross-language canonical).
- `sitemap-index.xml` omits `/sitemap-news.xml`; no `lastmod` on child sitemaps; `sitemap-entity.xml` is 19 MB.
- Locale auto-redirect on `Accept-Language` (`_middleware.ts:211-217`) — residual redirect hazard for AI crawlers sending the header.
- Missing per-page OG images on non-product pages (shared default); product `og:image` goes through the `/images/*` → R2 301.
- No CSP/HSTS anywhere in repo; `security.txt` expires 2026-12-31; `_headers` cache rules for `/images/*`/`/files/*` are largely dead (middleware 301s first).

---

## 3. GEO / AI Infrastructure

- **Vectorize RAG covers 3/34 locales** (`wrangler.toml:23 INDEX_LOCALES="en,de,es"`); 31 locales fall back to keyword search. The config comment (3,684 chunks) is stale vs current corpus (en+de+es = 726).
- **`llms-full.txt` does not exist** but is referenced by robots.txt comments and checked by `geo-score.ts:27,33` — the automation GEO score permanently fails that check.
- AI corpus pipeline is sound: `generate-ai-corpus.mjs` skips folded/noindex/thin pages, 34 locale files, bge-m3 1024-dim manifest.
- robots.txt: full AI opt-in (17 named agents), `llms.txt` hand-maintained (~1.7 KB; comments claim 6 KB).
- `seo-pipeline.mjs` is sample-data demo code, not wired into CI (dead weight).
- Non-standard signals (`ai-intent`, `Content-Signal`, `LLM-TXT`) have no engine support — harmless, don't invest further.

---

## 4. Content Depth & i18n

- 25 guide pages (9 industries + 7 hazards + 4 solutions + 5 resources) share one skeleton; hazards copy is genuinely differentiated, industries are overview-level, oil-gas/general-industry read as generic PPE marketing.
- **Translation coverage:** 19 of ~36 translatable page families are localized ×33 (all hazards, 8/9 industries incl. automotive as of 2d, team, RAQ). **Untranslated ×33:** Solutions (5), Resources (6), About, Contact body, `facility-maintenance` industry, homepage hero/FAQ blocks, FAQ content (25 EN-only FAQs).
- Homepage content is hardcoded in the template (`[lang]/index.astro:26-168`) — not YAML-driven like the rest; DE homepage ships an EN hero H1.
- `related_products.category` choices are crude: `MEN` reused for 5 industry pages (incl. construction, which should show hi-vis).
- News: 8 posts, fresh (2026-09-28 → 2026-11-23), EN-only content, 15-locale UI shell.
- `testimonials.yaml` and `hero-images.yaml` are empty; no case studies/whitepapers anywhere.
- Nav doesn't link the hub pages (`/solutions/`, `/industries/`, `/hazards/`, `/resources/`) — only leaves.

---

## 5. Conversion Paths

| #   | Gap                                                                                                                                                                                                                                     | Severity                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| C1  | **RFQ B2B fields dropped server-side** — `orderVolume`, `customization`, `productInterest`, `consent` never parsed/stored/emailed; D1 hardcodes `quantity:'unsure'`, `businessType:'other'` (`contact-worker/index.ts:162-217,326-327`) | Critical                 |
| C2  | **GuidePage CTA mismatch** — every "Request a quote" button on 25 guide pages links `/contact/` (hardcoded `GuidePage.astro:142`), bypassing the RAQ funnel                                                                             | High                     |
| C3  | Product CTAs → `/contact?product=…`, not `/request-a-quote/`; three competing quote entry points, no unified funnel                                                                                                                     | High                     |
| C4  | No published pricing, MOQ, or lead times (`facts.json` commercial fields blank)                                                                                                                                                         | Medium                   |
| C5  | Zero trust evidence: no testimonials, no case studies, empty certifications, generic "Quality & Warranty" block                                                                                                                         | Medium                   |
| C6  | RAQ page is thin (4-line YAML) — no per-style quantity matrix, deadline, delivery terms, sample flow ("Get a Sample" = contact form + `&sample=1`)                                                                                      | Medium                   |
| C7  | FAQ promises per-product size charts that don't exist                                                                                                                                                                                   | Medium                   |
| C8  | No buyer-side accounts or quote tracking (login/register gate admin only)                                                                                                                                                               | Low (by design, for now) |

Consistency verified clean: info@workvigor.com / +1-279-213-1111 / Montclair CA address / VATRAD GROUP CO., LTD match across facts.json, contact/about/faqs and templates (though RAQ/contact templates hardcode rather than read facts.json).

---

## 6. Safety Content & Evidence (Phase 4 target)

- **Strong:** hazard guides cite real standards — NFPA 70E PPE category table with exact cal/cm² thresholds (`hazards-arc-flash.yaml:22-27`), NFPA 2112, ANSI/ISEA 107, OSHA, one ASTM F1506 mention. FR care rules in `resources-care-guide.yaml` are genuinely useful.
- **Hollow:** hi-vis guidance hedges ("for example under ANSI/ISEA 107 type standards"); no links to standards, no test reports, no per-SKU certification mapping; the Disclaimer (`DisclaimerBody.astro:25`) even disclaims that compliance "is claimed or implied."
- **Contradiction:** product descriptions claim "CAT 2 AR/FR… NFPA 2112 compliant" while the compliance layer is empty and the FAQ deflects to "verify… before ordering."
- **Acute (see §1.2):** false FR FAQ claims on 7–8 non-FR products; FR category polluted with non-FR items. This is a safety/compliance exposure, not just a taxonomy problem.

---

## 7. Prioritized Issue Register

### P0 — Fix immediately (safety/compliance + data loss)

1. Reclassify misfiled products (§1.2 table) — at minimum remove non-FR items from Flame Resistance and kill the false FR FAQ inheritance; add a per-product `frClaim`/`certs` flag so FR copy only renders for verified FR styles.
2. Fix `contact-worker` to parse + persist + email `orderVolume`, `customization`, `productInterest` (C1).
3. Fix Product JSON-LD broken URLs (`/request-quotation/` → `/request-a-quote/`) and spec duplication (§1.5).
4. Create `[lang]` routes (or root-only suppress hreflang) for `/customer-support/` + `/shipping-returns/` (T1).

### P1 — High (SEO/GEO correctness)

5. Reorder build: fold before sitemap generation, or make `collectPages` canonical-aware (T2).
6. Localized homepages: per-locale title/description, pass `lang` to `buildGraph()`, reconsider folding to `/` (T3).
7. Fix word-gate exclusion of `/women/`, `/high-visibility/`, `/chefwear/` — add content or lower gate for category pages (T4).
8. Unify Organization JSON-LD through `buildGraph()` on all pages; retire the Layout global block.
9. Create `llms-full.txt` (or remove references + fix `geo-score.ts`).
10. Route all quote CTAs to `/request-a-quote/` (C2, C3).

### P2 — Structural (maps to docx Phases 2-6)

11. Product data model: add structured SKU, fabric, sizes/colors, care, certs fields; make MDX the sole SSOT or merge artifacts; wire Keystatic to the SSOT (docx P2).
12. Safety Evidence Registry: per-SKU standards mapping, links, test-report references (docx P4).
13. Solutions pages as real conversion centers: process, capabilities, decoration methods, tiers (docx P6).
14. Size charts per product; remove/fulfill the FAQ claim (C7).
15. i18n backlog: homepage YAML-ification + localization; Solutions/Resources/About translation; facility-maintenance batch.
16. Publish MOQ/pricing/lead-time policy (C4) — requires business input.
17. Trust evidence: testimonials/case studies intake (C5) — requires business input.
18. Vectorize locale expansion or honest keyword-fallback UX (§3).
19. Hygiene: dead `seo-pipeline.mjs`, stale comments, `security.txt` expiry, `publishDate` normalization, typos, naming (§1.4).

---

## 8. Proposed Sequencing (supersedes docx M1 pending approval)

| Wave                     | Items                                                                                             | Est.      |
| ------------------------ | ------------------------------------------------------------------------------------------------- | --------- |
| Wave 0 (P0 hotfix)       | Register items 1-4                                                                                | 1-2 days  |
| Wave 1 (SEO correctness) | Items 5-10                                                                                        | 2-3 days  |
| Wave 2 (docx P2)         | Product data model + category taxonomy rework, batch 2e and further translation paused until done | 1-2 weeks |
| Wave 3 (docx P4+P6)      | Safety Evidence Registry + Solutions conversion centers                                           | 1-2 weeks |

Batch 2e (facility-maintenance) and any further language expansion remain **paused** per docx §6.6 until Wave 2 lands.

---

## 9. Approval Checkpoint

Per the plan, Phase 2 begins only after explicit approval. Recommended first action on approval: create branch `workvigor-geo-v2-1-audit` → commit this audit → tag `AUDIT-BASELINE` → execute Wave 0.

---

## 10. Execution Log

### Wave 0 + Wave 1 — shipped (commit `ca0d9fb`, all three workflows green)

W0.1-W0.4 (category reclassification with D1 migration 0004, JSON-LD fixes,
root-only hreflang, build reorder) and W1.5-W1.10 (language home metadata,
three category pages word-gate, single buildGraph, llms-full.txt, unified CTA).

### Wave 2 (docx P2+P3) — shipped this wave

**Live bug found and fixed:** `[lang]/[category].astro` lowercased the UNION
category (`FLAME_RESISTANCE` -> `flame_resistance`) and could never match the
hyphen `activeCategory`, so multi-word locale category pages rendered 0 products
(/de/flame-resistance, /de/high-visibility, /de/medical-wear). Fixed at the data
layer: products.ts categories are now emitted in hyphen form, the single
remaining UNION consumer matches automatically. Post-fix dist counts: FR 26,
hi-vis 5, medical 6 cards.

**Product data model (docx P2):**

- Generator (`scripts/generate-workvigor-data.mjs`) now derives structured fields
  from scrape text only (no invented facts): `productType` (38 ordered rules,
  107/107 coverage), `gender` (women 22 / men 41 / unisex 44), `protection`
  (10 distinct values; flame-resistant 28, arc-rated 17, high-visibility 7),
  `hazards` (6), `industries` (only the 9 existing industry-page slugs;
  category defaults mirror audience claims), `fabric` (43/107 with real blend
  data), `keyFeatures` (91/107).
- products.ts emits the new Workvigor-native `ProductRecord` interface (category
  in hyphen slug form; `CATEGORY_UNION` and watersports fields removed). MDX
  frontmatter gains 7 optional fields + expanded `specs` rows.
- New shared taxonomy module `src/utils/categories.ts` (eval-safe, no astro
  imports): category/industry/hazard/protection labels; re-exported via
  `src/utils/products.ts`.
- `src/types.d.ts` Product interface and `content.config.ts` product schema
  updated to the new field set (environment/water_condition/skill removed).

**Drift gate:** new `scripts/validate-product-data.mjs` (esbuild-evals
products.ts + categories.ts, parses MDX with gray-matter) validates slug sets,
11 shared fields, taxonomy slugs, category label consistency, image files and
U+FFFD. Wired into `npm run build` (after image dimensions, before astro build)
and `check:astro`. PASS 107/107.

**Product page template (docx P3, 12-section, root + [lang]):** Quick Facts,
Key Features, Applications & Industries (industry-guide link cards), Protection
& Standards (protection + hazard chips with honest sourcing note), Fabric &
Construction (replaces Materials & Construction), Related Industry Guides,
protection badges in hero (replacing watersports environment tags), fabric +
protection in TLDR points. Skill-level card removed; hidden AI blocks
(use-case/attributes/key-features) rewritten to the new data model.

**Product listing:** new `src/components/widgets/ProductFacets.astro` adds
client-side 5-facet filtering (category/gender/type/protection/hazard) with
counts and reset, wired into root + [lang] `/products/`. Progressive
enhancement only: no new URLs, sitemap/robots unaffected.

**Verification:** `npm run check` four gates green (astro check 0 errors,
ESLint 0, Prettier 0, i18n PASS); `npm run build` green (validate-product-data
PASS, validate-dist PASS: 2576 sitemap URLs / 4 sitemaps / 5578 pages); dist
spot-checks confirm new sections on EN + JA product pages, facets on EN + DE
`/products/`, ItemList JSON-LD on category pages, zero retired brand spellings,
zero BOM/U+FFFD in changed sources.

**Known deferred (Wave 3+ candidates):** Fit & Sizing section (no size-chart
source data), certs remain empty (unverifiable), FAQ size-chart promise,
facts.json MOQ/lead-time blanks, empty testimonials/hero-images YAML,
seo-pipeline.mjs dead code, security.txt expiry 2026-12-31.

### Wave 3 (docx P4+P6) — Safety Evidence Registry + Solutions conversion

**W3.1 Safety Evidence Registry (docx P4):** new
`src/data/safety-evidence.yaml` — 20 products / 41 published safety claims,
every claim registered as `supplier_claimed` with `pending` review and the
original storefront page as source (`verified` requires certificates on file;
`restricted` must not be published). Standards referenced in copy were
verified against the real documents: NFPA 70E CAT 1-4 (4/8/25/40 cal/cm²),
NFPA 2112 (flash fire), NFPA 652/654 (combustible dust), ANSI/ISEA 107
(Class 1-3), ASTM F955 (molten splash).

**Claims gate:** new `scripts/validate-safety-claims.mjs` (ASCII-only source,
® escaped) scans products.ts JSON + product MDX raw text for regulated claim
patterns (CAT [1-4], NFPA, ASTM, ANSI, arc rating, ATPV, cal/cm²,
certification/compliance wording, OSHA), normalizes tokens, and hard-fails on
any published claim not matched in the registry. Wired into `npm run build`
(after validate-product-data) and `check:astro`. PASS 41/41. Claim token
distribution: 12x CAT 2, 8x NFPA 2112, 8x COMPLIANT, 4x ARC RATING, 4x CAT 1,
1x each CAT 3 / CAT 4 / COMPLIANCE / OSHA / NFPA 70E-2021.

**W3.2 PPE disclaimer (docx 3.9):** both product templates (root + [lang])
append a Protection & Standards safety disclaimer paragraph
(`data-ai-block="safety-disclaimer"`) stating published specifications are
supplier-claimed and not independently certified, and PPE selection is the
buyer's responsibility.

**W3.3 Live bug fix (regression from Wave 2):** all guide YAML
`related_products.category` values were still in UNION form
(`FLAME_RESISTANCE`/`MEN`/...), which after the Wave 2 hyphen migration
matched zero products — every hazard/industry/solution page silently lost its
related-products section. Batch-fixed ~383 YAML files (root + 34 locale
dirs) to hyphen slugs, UTF-8 no BOM; case-sensitive verification: 0 UNION
remaining; 660 YAML parse clean via js-yaml; non-ASCII locale content
(ja/ar/he/ru) spot-checked intact.

**W3.4 GuidePage extensions:** `GuidePage.astro` now renders `faq` (accordion
via details/summary + FAQPage JSON-LD) and `safety_disclaimer`
(`data-ai-block="safety-disclaimer"`) from page YAML; `review` metadata
(reviewed_date/status/scope) passes through the generator transparently.

**W3.5 Hazard guide content (7 root YAMLs):** arc-flash, flash-fire,
chemical-splashes, combustible-dust, high-visibility, molten-metals,
hazardous-industries each gained 3-question FAQ + safety disclaimer +
`review` block (reviewed_date 2026-12-01, approved, scope noted).

**W3.6 Solutions conversion centers (docx 3.14, 4 root YAMLs):**
business-workwear (corporate procurement section), bulk-workwear (size
distribution / color selection / order planning), custom-uniforms
(customization process: brand assets, embroidery / screen printing / heat
transfer as methods to confirm, honest "confirm with your quote" wording for
minimums and sampling), uniform-programs (long-term management: size records,
replacement rhythm, multi-location consistency). Each gained a 4-question
FAQ; CTAs point at `/request-a-quote/`. No invented MOQ, lead times, or
decoration capabilities.

**W3.7 Hygiene:** `security.txt` Expires renewed to 2027-12-31 (was
2026-12-31).

**Verification:** `npm run check` four gates green; `npm run build` green
(validate-product-data PASS 107/107, validate-safety-claims PASS 41/41,
validate-dist PASS: 2723 sitemap URLs / 4 sitemaps / 5578 pages, 5544 pages
built); dist spot-checks: FAQPage JSON-LD + accordion on solutions and hazard
pages, safety-disclaimer block on hazard + product pages, related-products
section back on all sampled guide pages (arc-flash, flash-fire, molten-metals,
business-workwear, uniform-programs — 8 product links each).
