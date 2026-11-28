/**
 * Page-level titles that live in a template rather than in a page YAML.
 *
 * Many `src/pages/[lang]/…` routes carry a hand-written `PAGE_META` / `META`
 * title map for the 16 long-standing locales and an English literal as the last
 * fallback, so the newer locales shipped an English `<title>`. The English
 * literals are collected here under stable keys, `page-title-l10n-mt.ts` holds the
 * machine translations for every locale, and the templates read
 * `pageTitle(key, lang)` — curated entries still win, generated ones fill the gap.
 */
import { PAGE_TITLE_MT } from './page-title-l10n-mt';
import { cleanLocalizedText } from '~/i18n/page-title';

/** English source title for every key. Keys are stable; templates reference them. */
export const PAGE_TITLE_EN: Record<string, string> = {
  'compare-index': 'Comparisons & Buying Guides',
  contact: 'Contact',
  'custom-index': 'Custom Lab — OEM/ODM Inflatable Watercraft Manufacturer',
  'evidence-index': 'Evidence & Proof',
  'journal-index': 'Journal',
  'marine-industry': 'Inflatable Boat Guide — Complete Resource on Types, Materials, Selection & Safety',
  'randdcenter-hull-engineering': 'Hull Engineering Studio — CAD, FEA & Custom RIB Hull Design',
  'randdcenter-hydrodynamic-test-tank': 'Hydrodynamic Test Tank — Scale-Model Towing & Hull Optimisation',
  'randdcenter-prototype-workshop': 'Prototype Workshop — Full-Scale RIB Prototyping & Sea Trials',
  'randdcenter-pvc-fabric-lab': 'PVC Fabric Lab — Material Testing for Inflatable Boats',
  'randdcenter-quality-inspection-lab': 'Quality & Inspection Lab — ISO-Compliant RIB Testing & Certification',
  'randdcenter-rf-welding': 'RF Welding Center — Dielectric Bonding for Airtight Seams',
  'research-index': 'Research & Knowledge Center',
  'use-cases-index': 'Use Cases & Applications',
  'v2-index': 'Content Library',
  warranty: 'Warranty',
};

/**
 * Localized title for a template-level page. Falls back to the English source
 * when the locale has no generated entry (or when the key is unknown).
 */
export function pageTitle(key: string, lang: string | undefined): string {
  const en = PAGE_TITLE_EN[key] ?? '';
  if (!lang || lang === 'en') return en;
  return cleanLocalizedText(PAGE_TITLE_MT[lang]?.[key]) || en;
}
