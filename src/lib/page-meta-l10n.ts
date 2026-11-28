/**
 * Page-level meta descriptions that live in the template rather than in a page YAML.
 *
 * Many `src/pages/[lang]/…` routes carry a hand-written English `PAGE_DESC` / `META`
 * map with the 16 long-standing locales and an English literal as the last fallback,
 * so the newer locales shipped an English `<meta name="description">`. The English
 * literals are collected here under stable keys, `page-meta-l10n-mt.ts` holds the
 * machine translations for every locale, and the templates now read
 * `PAGE_DESC[lang]?.description || pageMetaDescription(key, lang)` — the curated
 * entries still win, the generated ones only fill the gaps.
 *
 * `pageMetaFromPage()` is the variant for routes that render a translated page YAML:
 * the localized `hero.subtitle` of that YAML is a better description than a machine
 * translation of an English template literal, so it is preferred when present.
 */
import { PAGE_META_MT } from './page-meta-l10n-mt';
import { cleanLocalizedText } from '~/i18n/page-title';

/** English source text for every key. Keys are stable; templates reference them. */
export const PAGE_META_EN: Record<string, string> = {
  'academy-index':
    'Guides and tutorials for every skill level — from SUP basics to advanced rescue techniques. Learn at your own pace with Aquafarer Academy.',
  'custom-index':
    'OEM/ODM inflatable boat & SUP manufacturer. Custom designs, private label, bulk production. MOQ 5–10 units (SUP/kayak), 2–5 units (RIB), CE certified, 30-day lead time. China factory direct.',
  'geo-report':
    'Aquafarer GEO report — knowledge-graph size, relation coverage and system health for the multilingual marine equipment knowledge base.',
  'journal-index': 'Surf guides, gear comparisons, and ocean stories.',
  'marine-industry':
    'A comprehensive guide to inflatable boats covering types, construction methods, materials comparison, selection criteria, safety standards, and maintenance.',
  'randdcenter-hydrodynamic-test-tank':
    'Validate your RIB hull performance with our hydrodynamic test tank. Scale-model towing, planing analysis, and fuel efficiency testing. Book a tank test session today.',
  'randdcenter-hull-engineering':
    'Explore our Hull Engineering Studio for CAD design, finite element analysis (FEA), and custom HDPE/aluminium/fibre glass hull development. Contact our engineering team to start your next RIB project.',
  'randdcenter-prototype-workshop':
    'From CAD to sea-ready boat in 8-12 weeks. Our Prototype Workshop builds, rigs, and sea-trials custom RIBs and inflatable boats. Start your prototype project today.',
  'randdcenter-pvc-fabric-lab':
    'Scientific material testing from fibre to finished tube. Tensile strength, UV weathering, low-temperature flexibility, and abrasion resistance for PVC fabrics. Contact our lab team for a custom fabric specification.',
  'randdcenter-quality-inspection-lab':
    'Independent quality verification for inflatable boats. Tensile testing, air-retention cycling, seam peel tests, and material certification. Contact our quality lab for third-party testing.',
  'randdcenter-rf-welding':
    'Radio-frequency welding technology delivering compliant airtight seams. Peel testing, air-retention validation, and custom seam specifications. Discuss your welding requirements with our team.',
  'request-quotation':
    "Submit your product requirements for a detailed quotation from Aquafarer's manufacturing team. We respond within 2 business days.",
  'research-index':
    'In-depth technical research on inflatable watercraft: drop stitch engineering, PVC vs Hypalon materials, CE certification, SUP thickness guide, and OEM sourcing.',
  'research-engineering-whitepaper':
    'Authoritative technical reference on drop-stitch core construction, PVC vs Hypalon materials, high-pressure vessel testing, and watercraft manufacturing standards.',
  resources:
    'Download product catalogs, OEM manufacturing guides, buyer checklists, and technical documentation for marine equipment procurement.',
  contact: 'Get in touch with Aquafarer — sales, support and partnership enquiries answered within one business day.',
  'v2-index':
    'Aquafarer content library — guides, comparisons, problem solvers, and brand stories for water sports enthusiasts.',
  warranty:
    'Aquafarer 5-year limited warranty coverage for inflatable boats, SUPs, and marine products. Tube fabric, seams, hull structure, and valve warranty terms.',
};

/**
 * Localized description for a template-level page. Falls back to the English source
 * when the locale has no generated entry (or when the key is unknown).
 */
export function pageMetaDescription(key: string, lang: string | undefined): string {
  const en = PAGE_META_EN[key] ?? '';
  if (!lang || lang === 'en') return en;
  return PAGE_META_MT[lang]?.[key] || en;
}

/**
 * Description for a route backed by a translated page YAML: the localized hero
 * subtitle wins, the English template literal stays the fallback (and stays the
 * description of the English page itself).
 */
export function pageMetaFromPage(page: any, lang: string | undefined, fallback: string): string {
  if (!lang || lang === 'en') return fallback;
  const text = cleanLocalizedText(page?.hero?.subtitle || page?.subtitle || page?.description);
  return text || fallback;
}
