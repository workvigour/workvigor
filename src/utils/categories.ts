import type { ProductCategory } from '~/types';

/**
 * Shared product taxonomy — single source for category/industry/hazard labels.
 * Keep in sync with scripts/generate-workvigor-data.mjs (CATEGORY_LABELS) and the
 * /industries/{slug}/ pages (src/data/pages/industries-*.yaml).
 * No Astro runtime imports in this module (build scripts eval it).
 */
export const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  men: "Men's Workwear",
  women: "Women's Workwear",
  'high-visibility': 'High Visibility',
  'flame-resistance': 'Flame Resistance',
  'medical-wear': 'Medical Wear',
  chefwear: 'Chefwear',
  accessories: 'Accessories',
};

/** Slugs match the industry guide pages under /industries/{slug}/. */
export const INDUSTRY_LABELS: Record<string, string> = {
  automotive: 'Automotive Workwear',
  construction: 'Construction Workwear',
  'electric-utility': 'Electric Utility Workwear',
  'facility-maintenance': 'Facility Maintenance Workwear',
  'general-industry': 'General Industry Workwear',
  'laboratories-material-handling': 'Laboratories & Material Handling',
  manufacturing: 'Manufacturing Workwear',
  'oil-gas': 'Oil & Gas Workwear',
  'warehouse-logistics': 'Warehouse & Logistics Workwear',
};

/** Hazard slugs derived from verified protection claims in product descriptions. */
export const HAZARD_LABELS: Record<string, string> = {
  'arc-flash': 'Arc flash',
  'flash-fire': 'Flash fire',
  'chemical-splash': 'Chemical splash',
  'molten-metal-splash': 'Molten metal splash',
  'low-visibility': 'Low-visibility work zones',
  cuts: 'Cut hazards',
};

/** Protection slugs derived from verified claims in product descriptions. */
export const PROTECTION_LABELS: Record<string, string> = {
  'flame-resistant': 'Flame resistant',
  'arc-rated': 'Arc rated',
  'chemical-splash': 'Chemical splash',
  'high-visibility': 'High visibility',
  'cut-resistant': 'Cut resistant',
  'tear-resistant': 'Tear resistant',
  'anti-static': 'Anti-static',
  'water-resistant': 'Water resistant',
  waterproof: 'Waterproof',
  'uv-protection': 'UV protection',
  'insect-repellent': 'Insect repellent',
  'molten-metal': 'Molten metal',
};
