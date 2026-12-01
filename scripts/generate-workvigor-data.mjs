// Generate the Workvigor product system from scraped Wix data:
//   1. assign each product a primary category
//   2. download product images (sitemap per-product URLs) -> public/images/workvigor/products/*.webp
//   3. write src/data/products.ts (ProductRecord[])
//   4. replace src/content/products/*.md(x) with 107 Workvigor products
// Usage: node scripts/generate-workvigor-data.mjs [--no-images]
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIR = path.join(ROOT, 'scripts', 'workvigor-scrape');
const IMG_DIR = path.join(ROOT, 'public', 'images', 'workvigor', 'products');
const WITH_IMAGES = !process.argv.includes('--no-images');

const readJsonl = (f) =>
  fs
    .readFileSync(path.join(DIR, f), 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l));

const rawProducts = readJsonl('products.jsonl');
const rawCategories = readJsonl('categories.jsonl');
console.log(`products: ${rawProducts.length}, categories: ${rawCategories.length}`);

// ---------- helpers ----------
// Brand normalization: the Wix source used "WorkVigour" / "WorkStylePlus" /
// "work-style-plus" spellings; the brand is uniformly "Workvigor" everywhere.
const BRAND_TEXT_RE = /work[\s_-]*vigour|work[\s_-]*style[\s_-]*plus/gi;
const normalizeText = (s) => String(s || '').replace(BRAND_TEXT_RE, 'Workvigor');

const normalizeSlug = (s) =>
  String(s || '')
    .replace(/work-style-plus-/g, 'workvigor-')
    .replace(/workstyleplus-/g, 'workvigor-')
    .replace(/workstyleplus/g, 'workvigor-')
    .replace(/workvigour/g, 'workvigor')
    .replace(/--+/g, '-');

const normalizeName = (n) =>
  normalizeText(n)
    .replace(/\s+/g, ' ')
    .replace(/\s*-\s*W([MHLPSC])(\d+)/g, '-W$1$2')
    .trim();

const cleanPrice = (p) => {
  if (!p) return null;
  const m = p.match(/\$([0-9][0-9,]*\.?\d*)/);
  return m ? m[1].replace(/,/g, '') : null;
};

const firstSentence = (t) => {
  if (!t) return '';
  const m = t.match(/^[^.!?]*[.!?]/);
  return (m ? m[0] : t).trim();
};

// ---------- category sets from scraped category pages ----------
const catNames = (slug) => {
  const c = rawCategories.find((x) => x.slug === slug);
  if (!c) return new Set();
  return new Set(
    [...new Set((c.dom.items || []).map((i) => (i.name || '').trim()).filter(Boolean))].map(normalizeName)
  );
};
const chefSet = catNames('chefwear');
const medicalSet = catNames('medical-wear');
const frSet = new Set([
  ...catNames('flame-resistance'),
  ...catNames('copy-of-electric-utility'),
  ...catNames('copy-of-chemical-splash'),
]);
const accSet = catNames('copy-of-accessories');

const CATEGORY_LABELS = {
  men: "Men's Workwear",
  women: "Women's Workwear",
  'high-visibility': 'High Visibility',
  'flame-resistance': 'Flame Resistance',
  'medical-wear': 'Medical Wear',
  chefwear: 'Chefwear',
  accessories: 'Accessories',
};
const CATEGORY_UNION = {
  men: 'MEN',
  women: 'WOMEN',
  'high-visibility': 'HIGH_VISIBILITY',
  'flame-resistance': 'FLAME_RESISTANCE',
  'medical-wear': 'MEDICAL_WEAR',
  chefwear: 'CHEFWEAR',
  accessories: 'ACCESSORIES',
};

const CATEGORY_OVERRIDES = {
  'comfort-knit-t-shirt': 'flame-resistance',
  'high-performance-tactical-polo': 'men',
  'short-sleeve-basic-work-shirt': 'men',
  'workvigor-men-s-fr-overall-with-reflective-trim': 'flame-resistance',
  gl1016: 'accessories',
  'cut-resistant-gloves': 'accessories',
  'workvigor-molten-metal-enhanced-visibility-work-coat': 'flame-resistance',
  'workvigor-fr-lab-coat': 'flame-resistance',
  'workvigor-women-s-fr-lab-coat-with-knit-cuffs': 'flame-resistance',
  'workvigor-men-s-fr-lab-coat-with-knit-cuffs': 'flame-resistance',
  'workvigor-women-s-fr-cp-lab-coat': 'flame-resistance',
  'workvigor-fr-cp-disposable-overall': 'flame-resistance',
  'workvigor-women-sun-hoodie-wwh1': 'women',
  'workvigor-women-work-hoodie-wwh2': 'women',
  'workvigor-women-work-hoodie-wwh3': 'women',
  'workvigor-women-long-sleeve-shirt-wwls1': 'women',
  'workvigor-women-long-sleeve-shirt-wwls2': 'women',
  'workvigor-men-wind-jacket-wmj4': 'men',
  'workvigor-men-hoodie-and-vest': 'men',
  'workvigor-men-coverall-with-knee-pads-wmc1': 'men',
};

function assignCategory(slug, name) {
  const n = name;
  if (CATEGORY_OVERRIDES[slug]) return CATEGORY_OVERRIDES[slug];
  if (chefSet.has(n)) return 'chefwear';
  if (medicalSet.has(n)) return 'medical-wear';
  if (/hi[- ]?vis|high[- ]visibility|enhanced visibility|reflective/i.test(n)) return 'high-visibility';
  if (frSet.has(n) || /\bFR\b|flame|arc rated|arc-rated|nomex|molten metal|welding|fire/i.test(n))
    return 'flame-resistance';
  if (accSet.has(n) || /hat|cap |cap$|beanie|bandana|balaclava|face covering|hard hat liner|gloves/i.test(n))
    return 'accessories';
  if (/women/i.test(n)) return 'women';
  if (/men/i.test(n)) return 'men';
  return 'accessories';
}

// ---------- per-category copy templates ----------
const COPY = {
  men: {
    problem:
      'Work crews need durable, comfortable men\u2019s workwear that survives daily shifts, repeated washing and demanding job sites.',
    audience: 'Safety managers, procurement teams and distributors outfitting male industrial, trade and field crews.',
    useCases: [
      'Daily industrial and trade work',
      'Construction and field operations',
      'Uniform programs for workforce teams',
    ],
    comparison:
      'Compared with generic off-the-shelf workwear, Workvigor men\u2019s garments are purpose-built for professional use, with reinforced construction and fabrics selected for long service life.',
    faq: [
      {
        q: 'What sizes are available?',
        a: 'This style is produced in a range of standard sizes; contact us for the current size availability and size chart.',
      },
      {
        q: 'Can this product be customized for our team?',
        a: 'Yes. Workvigor supports custom colors, logos and labeling for team and uniform orders. Contact us for details.',
      },
    ],
  },
  women: {
    problem:
      'Women in industrial, medical and service roles need workwear with a real women\u2019s fit \u2014 not a smaller men\u2019s cut \u2014 without giving up durability or protection.',
    audience:
      'Safety managers, procurement teams and distributors outfitting women in industrial, service and professional roles.',
    useCases: [
      'Women\u2019s-fit industrial workwear',
      'Service and facility uniforms',
      'Professional team apparel programs',
    ],
    comparison:
      'Compared with unisex or men\u2019s-sized alternatives, Workvigor women\u2019s styles are patterned for a women\u2019s silhouette while keeping the same work-grade fabrics and construction.',
    faq: [
      {
        q: 'What sizes are available?',
        a: 'This style is produced in a range of standard women\u2019s sizes; contact us for the current size availability and size chart.',
      },
      {
        q: 'Can this product be customized for our team?',
        a: 'Yes. Workvigor supports custom colors, logos and labeling for team and uniform orders. Contact us for details.',
      },
    ],
  },
  'high-visibility': {
    problem:
      'Crews working near traffic, heavy equipment or low-light operations need high visibility garments that keep workers seen, shift after shift.',
    audience: 'Safety managers and procurement teams for road work, warehousing, logistics and utility crews.',
    useCases: [
      'Roadside and traffic-adjacent work',
      'Warehouse and logistics operations',
      'Utility and infrastructure crews',
    ],
    comparison:
      'Compared with standard workwear, high visibility styles use conspicuity materials and colorways so workers stay visible in daylight and low light.',
    faq: [
      {
        q: 'Is this garment suitable for roadside work?',
        a: 'This style is designed for high-visibility applications. Confirm the applicable standard and class for your worksite before ordering.',
      },
      {
        q: 'What sizes are available?',
        a: 'Produced in a range of standard sizes; contact us for current size availability and decoration options.',
      },
    ],
  },
  'flame-resistance': {
    problem:
      'Workers exposed to flame, arc flash, molten metal or other thermal hazards need flame resistant garments that do not ignite and keep protection through the garment\u2019s life.',
    audience:
      'Safety managers and procurement teams for electric utility, oil and gas, welding, chemical and industrial operations.',
    useCases: [
      'Electric utility and arc-flash exposure',
      'Oil, gas and chemical operations',
      'Welding and hot-work environments',
    ],
    comparison:
      'Compared with non-FR workwear, flame resistant styles are made with FR fabrics that resist ignition and self-extinguish \u2014 protection that ordinary cotton or polyester cannot provide.',
    faq: [
      {
        q: 'Is this garment flame resistant?',
        a: 'Yes. This style is part of the Workvigor flame resistant line, built with FR fabrics for thermal-hazard environments.',
      },
      {
        q: 'What sizes are available?',
        a: 'Produced in a range of standard sizes; contact us for current size availability and the applicable FR specifications.',
      },
    ],
  },
  'medical-wear': {
    problem:
      'Medical, laboratory and nursing professionals need garments that stay professional through long shifts, frequent laundering and strict hygiene requirements.',
    audience: 'Purchasing teams for hospitals, clinics, laboratories, dental practices and senior-care facilities.',
    useCases: ['Hospitals and clinics', 'Laboratory and research work', 'Nursing and care facilities'],
    comparison:
      'Compared with general-purpose uniforms, medical styles use fabrics selected for frequent laundering, comfort through long shifts and a professional appearance.',
    faq: [
      {
        q: 'Is this garment suitable for clinical use?',
        a: 'Yes. This style is part of the Workvigor medical wear line for clinical, lab and care environments.',
      },
      {
        q: 'Can we order with our facility branding?',
        a: 'Yes. Workvigor supports custom colors, logos and labeling for facility and team orders.',
      },
    ],
  },
  chefwear: {
    problem:
      'Kitchen and hospitality crews need chefwear that stands up to heat, stains and long service shifts while looking professional front-of-house.',
    audience: 'Purchasing teams for restaurants, hotels, catering operations and commercial kitchens.',
    useCases: ['Restaurant and hotel kitchens', 'Catering and event service', 'Front-of-house culinary teams'],
    comparison:
      'Compared with generic kitchen apparel, Workvigor chefwear uses stain-resistant, easy-care fabrics and classic culinary styling built for commercial laundering.',
    faq: [
      {
        q: 'Is this garment suitable for commercial kitchens?',
        a: 'Yes. This style is part of the Workvigor chefwear line, built for the heat and wear of professional kitchens.',
      },
      {
        q: 'Can we add our restaurant logo?',
        a: 'Yes. Workvigor supports custom colors, logos and labeling for restaurant and hospitality orders.',
      },
    ],
  },
  accessories: {
    problem:
      'A complete workwear program needs the accessories \u2014 headwear, gloves, face coverings and support pieces \u2014 that keep crews protected and comfortable.',
    audience:
      'Safety managers, procurement teams and distributors completing workwear programs for industrial, service and outdoor crews.',
    useCases: ['Completing team workwear programs', 'Seasonal and weather protection', 'Jobsite comfort and coverage'],
    comparison:
      'Compared with consumer accessories, Workvigor accessories are made for work environments, with work-grade materials and construction.',
    faq: [
      {
        q: 'What material is this accessory made from?',
        a: 'See the product description for material details, or contact us for specifications.',
      },
      {
        q: 'Can we order accessories with our branding?',
        a: 'Yes. Workvigor supports custom colors and labeling for team orders.',
      },
    ],
  },
};

// ---------- build catalog ----------
const catalog = rawProducts.map((p) => {
  const rawSlug = p.slug;
  const slug = normalizeSlug(p.slug);
  const name = normalizeName(p.dom.name || slug);
  const category = assignCategory(slug, name);
  const price = cleanPrice(p.dom.price);
  const desc = normalizeText(p.dom.descriptionText || '').trim();
  const summary = firstSentence(desc) || `${name} from Workvigor.`;
  return {
    rawSlug,
    slug,
    name,
    category,
    price,
    comparePrice: cleanPrice(p.dom.comparePrice),
    desc,
    summary,
    images: p.sitemapImages || [],
    ogDesc: normalizeText(p.dom.ogDesc || '') || null,
    optionsText: normalizeText(p.dom.optionsText || '') || null,
    mainText: normalizeText(p.dom.mainText || '') || null,
  };
});

const catCount = {};
for (const c of catalog) catCount[c.category] = (catCount[c.category] || 0) + 1;
console.log('category distribution:', catCount);

fs.writeFileSync(path.join(DIR, 'catalog.json'), JSON.stringify(catalog, null, 2));

// ---------- rename existing images from raw (Wix) slugs to normalized slugs ----------
let renamed = 0;
for (const c of catalog) {
  if (c.rawSlug === c.slug) continue;
  for (let i = 1; i <= 30; i++) {
    const from = path.join(IMG_DIR, `${c.rawSlug}-${i}.webp`);
    if (fs.existsSync(from)) {
      fs.renameSync(from, path.join(IMG_DIR, `${c.slug}-${i}.webp`));
      renamed++;
    }
  }
}
console.log(`renamed ${renamed} existing image files to normalized slugs`);

// ---------- download images ----------
for (const c of catalog) {
  c.localImages = (c.images || []).map((_, i) => `/images/workvigor/products/${c.slug}-${i + 1}.webp`);
}
if (WITH_IMAGES) {
  fs.mkdirSync(IMG_DIR, { recursive: true });
  let done = 0;
  let failed = 0;
  const jobs = [];
  for (const c of catalog) {
    c.images.forEach((url, i) => {
      const out = path.join(IMG_DIR, `${c.slug}-${i + 1}.webp`);
      if (fs.existsSync(out) && fs.statSync(out).size > 1000) return;
      jobs.push({ url, out, slug: c.slug });
    });
  }
  console.log(`images to download: ${jobs.length}`);
  const CONCURRENCY = 6;
  let idx = 0;
  async function worker() {
    while (idx < jobs.length) {
      const j = jobs[idx++];
      try {
        const res = await fetch(j.url, { signal: AbortSignal.timeout(45000) });
        if (!res.ok) throw new Error(String(res.status));
        const buf = Buffer.from(await res.arrayBuffer());
        const tmp = j.out + '.tmp';
        fs.writeFileSync(tmp, buf);
        // convert to webp via sharp CLI-free: use sharp module
        const sharp = (await import('sharp')).default;
        await sharp(tmp)
          .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toFile(j.out);
        fs.unlinkSync(tmp);
        done++;
        if (done % 40 === 0) console.log(`  images: ${done}/${jobs.length}`);
      } catch (e) {
        failed++;
        console.log(`  IMG FAIL ${j.slug}: ${String(e).slice(0, 80)}`);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(`images done=${done} failed=${failed}`);
}

// ---------- write src/data/products.ts ----------
const featured = new Set(catalog.slice(0, 8).map((c) => c.slug));
function tsStr(s) {
  return `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
}
const records = catalog.map((c) => {
  const label = CATEGORY_LABELS[c.category];
  const copy = COPY[c.category];
  const descClean = c.desc || `${c.name} \u2014 ${label} from Workvigor.`;
  const definition = `${c.name} is ${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label} product from Workvigor, the workwear and uniform brand backed by 20+ years of industry experience.`;
  const howItWorks = c.desc
    ? c.desc
    : `Workvigor builds this ${label.toLowerCase()} style with work-grade materials and construction for daily professional use.`;
  const priceStr = c.price ? `$${c.price}` : 'Contact us for pricing';
  return `  {
    id: ${tsStr(c.slug)},
    name: ${tsStr(c.name)},
    image: ${tsStr(c.localImages && c.localImages[0] ? c.localImages[0] : '')},
    gallery: ${JSON.stringify(c.localImages || [])},
    category: '${CATEGORY_UNION[c.category]}',
    region: ['US', 'EU'],
    skill: 'professional',
    environment: ['workplace'],
    water_condition: [],
    safety_level: '${['high-visibility', 'flame-resistance', 'medical-wear'].includes(c.category) ? 'high' : 'medium'}',
    use_case: ${JSON.stringify(copy.useCases)},
    safety_rules: [],
    desc: ${tsStr(descClean)},
    definition: ${tsStr(definition)},
    problem: ${tsStr(copy.problem)},
    howItWorks: ${tsStr(howItWorks)},
    audience: ${tsStr(copy.audience)},
    ai_use_cases: ${JSON.stringify(copy.useCases)},
    ai_specs: {
      category: ${tsStr(label)},
      brand: 'Workvigor',
      price: ${tsStr(priceStr)},
      availability: 'In stock',
    },
    ai_comparison: ${tsStr(copy.comparison)},
    ai_faq: ${JSON.stringify(copy.faq)},
  },`;
});

const productsTs = `export interface ProductRecord {
  id: string;
  name: string;
  image: string;
  gallery: string[];
  category:
    | 'MEN'
    | 'WOMEN'
    | 'HIGH_VISIBILITY'
    | 'FLAME_RESISTANCE'
    | 'MEDICAL_WEAR'
    | 'CHEFWEAR'
    | 'ACCESSORIES';
  region: string[];
  skill: 'beginner' | 'intermediate' | 'advanced' | 'professional';
  environment: string[];
  water_condition: string[];
  safety_level: 'low' | 'medium' | 'high';
  use_case: string[];
  safety_rules: string[];
  desc: string;
  definition: string;
  problem: string;
  howItWorks: string;
  audience: string;
  best_for_business?: ('clubs' | 'resorts' | 'entrepreneurs')[];
  business_recommendation?: string;
  ai_use_cases: string[];
  ai_specs: Record<string, string>;
  ai_comparison: string;
  ai_faq: { q: string; a: string }[];
}

// Generated from the Workvigor Wix store catalog (scripts/generate-workvigor-data.mjs).
export const products: ProductRecord[] = [
${records.join('\n')}
];
`;
fs.writeFileSync(path.join(ROOT, 'src', 'data', 'products.ts'), productsTs);
console.log('wrote src/data/products.ts:', catalog.length, 'records');

// ---------- write MDX files ----------
const mdxDir = path.join(ROOT, 'src', 'content', 'products');
// delete old product files
for (const f of fs.readdirSync(mdxDir)) {
  if (f.endsWith('.md') || f.endsWith('.mdx')) fs.unlinkSync(path.join(mdxDir, f));
}
console.log('cleared old MDX files');

const yamlStr = (s) => `'${String(s).replace(/'/g, "''")}'`;

for (const c of catalog) {
  const label = CATEGORY_LABELS[c.category];
  const copy = COPY[c.category];
  const mainImg = c.localImages && c.localImages[0] ? c.localImages[0] : '/images/workvigor/products/default.webp';
  const gallery = (c.localImages || [])
    .slice(1)
    .map((u) => `  - url: ${u}\n    alt: ${yamlStr(c.name)}`)
    .join('\n');
  const bodyDesc = c.desc || '';
  const priceStr = c.price ? `$${c.price}` : 'Contact us';
  const mdx = `---
publishDate: 2026-11-28
title: ${yamlStr(c.name)}
summary: ${yamlStr(c.summary)}
description: ${yamlStr(c.desc || c.summary)}
image: ${mainImg}
${gallery ? `gallery:\n${gallery}\n` : ''}category: ${c.category}
tags:
  - Workvigor
  - ${yamlStr(label)}
specs:
  - label: Category
    value: ${yamlStr(label)}
  - label: Brand
    value: Workvigor
  - label: Price
    value: ${yamlStr(priceStr)}
  - label: Availability
    value: In stock
${c.price ? `price:\n  amount: '${c.price}'\n  currency: USD\n` : ''}inStock: true
featured: ${featured.has(c.slug)}
metadata:
  title: ${yamlStr(`${c.name} — Workvigor ${label}`)}
  description: ${yamlStr(c.desc || c.summary)}
---

${bodyDesc}

## Why choose this ${label.toLowerCase()} style

${copy.problem}

## Built for professional use

${copy.audience}

## Workvigor quality

Workvigor designs and manufactures professional workwear and uniforms backed by more than 20 years of industry experience. Every style is built for the demands of daily professional wear.
`;
  fs.writeFileSync(path.join(mdxDir, `${c.slug}.mdx`), mdx);
}
console.log('wrote', catalog.length, 'MDX files to src/content/products/');
console.log('DONE');
