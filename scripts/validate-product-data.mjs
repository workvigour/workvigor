// Validate that the two generated product artifacts stay in sync and consistent:
//   1. src/data/products.ts          (enrichment records, Workvigor-native schema)
//   2. src/content/products/*.mdx    (frontmatter + body)
// Both are emitted by scripts/generate-workvigor-data.mjs. Any drift (hand edits,
// partial regeneration, stale branch merges) fails the build here.
// Also validates taxonomy slugs against src/utils/categories.ts and that
// referenced local images exist in public/.
// Usage: node scripts/validate-product-data.mjs   (exit 1 on any issue)
import fs from 'node:fs';
import path from 'node:path';
import { transformSync } from 'esbuild';
import matter from 'gray-matter';

const ROOT = process.cwd();
const DATA_FILE = path.join(ROOT, 'src', 'data', 'products.ts');
const MDX_DIR = path.join(ROOT, 'src', 'content', 'products');
const CATEGORIES_FILE = path.join(ROOT, 'src', 'utils', 'categories.ts');

const issues = [];
const fail = (msg) => issues.push(msg);

// ---------- eval a type-only-import TS data module (no runtime imports) ----------
function evalTsModule(file) {
  const src = fs.readFileSync(file, 'utf8');
  const { code } = transformSync(src, { loader: 'ts', format: 'cjs' });
  const module = { exports: {} };
  new Function('exports', 'module', code)(module.exports, module);
  return module.exports;
}

const data = evalTsModule(DATA_FILE);
const records = data.products;
if (!Array.isArray(records) || records.length === 0) fail('src/data/products.ts exports no products array');

const cats = evalTsModule(CATEGORIES_FILE);
const CATEGORY_LABELS = cats.PRODUCT_CATEGORY_LABELS;
const INDUSTRY_KEYS = new Set(Object.keys(cats.INDUSTRY_LABELS));
const PROTECTION_KEYS = new Set(Object.keys(cats.PROTECTION_LABELS));
const HAZARD_KEYS = new Set(Object.keys(cats.HAZARD_LABELS));

// ---------- load MDX frontmatter ----------
const mdxFiles = fs
  .readdirSync(MDX_DIR)
  .filter((f) => f.endsWith('.md') || f.endsWith('.mdx'))
  .sort();
const mdx = new Map();
for (const f of mdxFiles) {
  const raw = fs.readFileSync(path.join(MDX_DIR, f), 'utf8');
  const { data: fm } = matter(raw);
  mdx.set(f.replace(/\.(md|mdx)$/, ''), fm);
}

// ---------- 1. slug set parity ----------
const recIds = new Set(records.map((r) => r.id));
const mdxIds = new Set(mdx.keys());
for (const id of recIds) if (!mdxIds.has(id)) fail(`products.ts record "${id}" has no MDX file`);
for (const id of mdxIds) if (!recIds.has(id)) fail(`MDX file "${id}.mdx" has no products.ts record`);
if (issues.length) {
  console.error('validate-product-data: FAILED\n' + issues.map((i) => '  - ' + i).join('\n'));
  process.exit(1);
}

// ---------- 2. per-product field parity ----------
const normArr = (a) => [...(a || [])].slice().sort().join('|');
const FIELD_CHECKS = [
  ['category', (fm, r) => [fm.category || '', r.category || '']],
  ['sku', (fm, r) => [fm.sku || '', r.sku || '']],
  ['productType', (fm, r) => [fm.productType || '', r.productType || '']],
  ['gender', (fm, r) => [fm.gender || 'unisex', r.gender || 'unisex']],
  ['fabric', (fm, r) => [fm.fabric || '', r.fabric || '']],
  ['protection', (fm, r) => [normArr(fm.protection), normArr(r.protection)]],
  ['hazards', (fm, r) => [normArr(fm.hazards), normArr(r.hazards)]],
  ['industries', (fm, r) => [normArr(fm.industries), normArr(r.industries)]],
  ['keyFeatures', (fm, r) => [normArr(fm.keyFeatures), normArr(r.keyFeatures)]],
  ['image', (fm, r) => [fm.image || '', r.image || '']],
  [
    'price',
    (fm, r) => [
      fm.price && fm.price.amount ? `$${fm.price.amount}` : 'Contact us for pricing',
      (r.ai_specs && r.ai_specs.price) || 'Contact us for pricing',
    ],
  ],
];

for (const r of records) {
  const fm = mdx.get(r.id);
  if (!fm) continue;
  if ((fm.title || '') !== (r.name || '')) fail(`[${r.id}] title/name drift: "${fm.title}" vs "${r.name}"`);
  for (const [field, get] of FIELD_CHECKS) {
    const [a, b] = get(fm, r);
    if (a !== b) fail(`[${r.id}] ${field} drift: MDX="${a}" vs products.ts="${b}"`);
  }
  // Taxonomy validation
  if (!(r.category in CATEGORY_LABELS)) fail(`[${r.id}] unknown category slug "${r.category}"`);
  for (const i of r.industries || []) if (!INDUSTRY_KEYS.has(i)) fail(`[${r.id}] unknown industry slug "${i}"`);
  for (const p of r.protection || []) if (!PROTECTION_KEYS.has(p)) fail(`[${r.id}] unknown protection slug "${p}"`);
  for (const h of r.hazards || []) if (!HAZARD_KEYS.has(h)) fail(`[${r.id}] unknown hazard slug "${h}"`);
  // Category label consistency (MDX specs[0])
  const catSpec = (fm.specs || []).find((s) => (s.label || '').toLowerCase() === 'category');
  if (catSpec && catSpec.value !== CATEGORY_LABELS[r.category])
    fail(`[${r.id}] category label drift: specs="${catSpec.value}" vs "${CATEGORY_LABELS[r.category]}"`);
  // Local image files must exist in public/
  for (const img of [r.image, ...(r.gallery || [])].filter(Boolean)) {
    if (img.startsWith('/images/') && !fs.existsSync(path.join(ROOT, 'public', img)))
      fail(`[${r.id}] missing image file: public${img}`);
  }
}

// ---------- 3. encoding scan ----------
const scanFile = (file) => {
  const c = fs.readFileSync(file, 'utf8');
  if (c.includes('\uFFFD')) fail(`${path.relative(ROOT, file)} contains U+FFFD (mojibake)`);
};
scanFile(DATA_FILE);
for (const f of mdxFiles) scanFile(path.join(MDX_DIR, f));

// ---------- result ----------
if (issues.length) {
  console.error(`validate-product-data: FAILED (${issues.length} issue${issues.length === 1 ? '' : 's'})`);
  for (const i of issues) console.error('  - ' + i);
  process.exit(1);
}
console.log(
  `validate-product-data: PASS — ${records.length} products, ${mdxFiles.length} MDX files in sync, taxonomy valid`
);
