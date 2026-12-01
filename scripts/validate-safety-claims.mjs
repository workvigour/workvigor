// Safety Evidence Registry gate (docx 3.8 / 3.10, audit Wave 3 / Phase 4).
// Every certification / standard / arc-rating / compliance claim published in
// product content must be registered in src/data/safety-evidence.yaml with an
// evidence status. Unregistered claims fail the build.
//
// Scanned sources (product claims are the risk surface):
//   1. src/data/products.ts          (enrichment records, JSON-scanned)
//   2. src/content/products/*.mdx    (raw file text, frontmatter + body)
//
// Usage:
//   node scripts/validate-safety-claims.mjs            (validate; exit 1 on unregistered claims)
//   node scripts/validate-safety-claims.mjs --init     (regenerate registry skeleton from current content)
import fs from 'node:fs';
import path from 'node:path';
import { transformSync } from 'esbuild';
import { load as yamlLoad, dump as yamlDump } from 'js-yaml';

const ROOT = process.cwd();
const DATA_FILE = path.join(ROOT, 'src', 'data', 'products.ts');
const MDX_DIR = path.join(ROOT, 'src', 'content', 'products');
const REGISTRY_FILE = path.join(ROOT, 'src', 'data', 'safety-evidence.yaml');
const INIT = process.argv.includes('--init');
const REG = '\\u00AE'; // registered sign, kept as escape so this file stays pure ASCII

// ---------- restricted claim patterns (case-insensitive) ----------
const PATTERNS = [
  new RegExp('CAT\\s?[1-4]', 'g'), // PPE category (CAT 2 / CAT2)
  new RegExp(`NFPA[${REG}\\s]*\\d[\\dA-Za-z-]*`, 'g'), // NFPA(R) 2112, NFPA 70e-2021
  new RegExp(`ASTM[${REG}\\s]*F?\\d[\\d-]*`, 'g'), // ASTM F1506
  new RegExp(`ANSI(?:[${REG}\\s/]*ISEA)?[${REG}\\s]*\\d[\\d-]*`, 'g'), // ANSI/ISEA 107
  new RegExp('ATPV', 'g'),
  new RegExp('cal/cm', 'g'),
  new RegExp('arc rating', 'g'),
  new RegExp('certifi\\w*', 'g'),
  new RegExp('complian\\w*', 'g'),
  new RegExp('OSHA', 'g'),
];

function normalizeToken(raw) {
  let t = raw.toUpperCase().replace(new RegExp(REG, 'g'), '').replace(/\s+/g, ' ').trim();
  const cat = t.match(/^CAT ?([1-4])$/);
  if (cat) t = `CAT ${cat[1]}`;
  return t;
}

// extract {token -> [context snippets]} from a text blob
function extractClaims(text) {
  const found = new Map();
  for (const re of PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      const token = normalizeToken(m[0]);
      if (!token) continue;
      const start = Math.max(0, m.index - 60);
      const snippet = text
        .slice(start, Math.min(text.length, m.index + m[0].length + 60))
        .replace(/\s+/g, ' ')
        .trim();
      if (!found.has(token)) found.set(token, []);
      const list = found.get(token);
      if (list.length < 2) list.push(snippet);
    }
  }
  return found;
}

// ---------- load products.ts ----------
function evalTsModule(file) {
  const src = fs.readFileSync(file, 'utf8');
  const { code } = transformSync(src, { loader: 'ts', format: 'cjs' });
  const module = { exports: {} };
  new Function('exports', 'module', code)(module.exports, module);
  return module.exports;
}

const data = evalTsModule(DATA_FILE);
const records = data.products;
if (!Array.isArray(records) || records.length === 0) {
  console.error('validate-safety-claims: FAILED - src/data/products.ts exports no products array');
  process.exit(1);
}
const recordIds = new Set(records.map((r) => r.id));

// ---------- collect claims per product ----------
// key: productId -> Map(token -> [snippets])
const claimsByProduct = new Map();
const addClaims = (id, text) => {
  const found = extractClaims(text);
  if (found.size === 0) return;
  if (!claimsByProduct.has(id)) claimsByProduct.set(id, new Map());
  const target = claimsByProduct.get(id);
  for (const [token, snippets] of found) {
    if (!target.has(token)) target.set(token, []);
    for (const s of snippets) if (target.get(token).length < 2) target.get(token).push(s);
  }
};

for (const r of records) addClaims(r.id, JSON.stringify(r));

const mdxFiles = fs
  .readdirSync(MDX_DIR)
  .filter((f) => f.endsWith('.md') || f.endsWith('.mdx'))
  .sort();
for (const f of mdxFiles) {
  const raw = fs.readFileSync(path.join(MDX_DIR, f), 'utf8');
  addClaims(f.replace(/\.(md|mdx)$/, ''), raw);
}

// ---------- --init: regenerate registry skeleton ----------
const STANDARD_ANNOTATION = {
  CAT: 'PPE Category per NFPA 70E as referenced in supplier copy; arc-rating test report not on file',
  NFPA: 'Standard referenced in supplier copy; no certificate or test report on file',
  ASTM: 'Standard referenced in supplier copy; no certificate or test report on file',
  ANSI: 'Standard referenced in supplier copy; no certificate or test report on file',
  OSHA: 'Regulation referenced in supplier copy; no documentation on file',
  ATPV: 'Arc thermal performance value referenced in supplier copy; test report not on file',
  'CAL/CM': 'Incident-energy unit referenced in supplier copy; test report not on file',
  'ARC RATING': 'Arc rating referenced in supplier copy; numeric ATPV/cal-cm2 test report not on file',
  CERTIFI: 'Certification wording in supplier copy; no named certificate on file',
  COMPLIAN: 'Compliance wording in supplier copy; no named certificate or audit on file',
};

function annotate(token) {
  for (const [prefix, note] of Object.entries(STANDARD_ANNOTATION)) if (token.startsWith(prefix)) return note;
  return 'Claim in supplier copy; no evidence on file';
}

if (INIT) {
  const products = {};
  for (const id of [...claimsByProduct.keys()].sort()) {
    const claims = [];
    for (const [token, snippets] of claimsByProduct.get(id)) {
      claims.push({
        token,
        as_published: snippets[0] || '',
        standard: annotate(token),
        certification_status: 'supplier_claimed',
        certification_provider: '',
        certificate_number: '',
        test_report: '',
        verified_date: '',
        source: 'supplier_pages',
        review_status: 'pending',
      });
    }
    products[id] = { claims };
  }
  const registry = {
    meta: {
      purpose:
        'Safety Evidence Registry - every certification / standard / arc-rating / compliance claim in product content must be registered here with its evidence status. Claims without evidence are not published (docx 3.8).',
      policy: [
        'supplier_claimed: the claim appears in the original Workvigor store product page (scrape source); no certificate on file yet.',
        'verified: certificate or test report on file. No product has this status yet.',
        'restricted: claim must NOT be published. No product content may carry a restricted claim.',
      ],
      sources: {
        supplier_pages: 'scripts/workvigor-scrape/products.jsonl - original Workvigor store product pages',
      },
      review_owner: 'unassigned',
      last_reviewed: new Date().toISOString().slice(0, 10),
    },
    products,
  };
  const out = yamlDump(registry, { lineWidth: 110, noRefs: true, sortKeys: false });
  fs.writeFileSync(REGISTRY_FILE, out, 'utf8');
  const nProducts = Object.keys(products).length;
  const nClaims = Object.values(products).reduce((a, p) => a + p.claims.length, 0);
  console.log(`validate-safety-claims: INIT wrote ${REGISTRY_FILE}`);
  console.log(`  products with claims: ${nProducts}, registered claims: ${nClaims}`);
  process.exit(0);
}

// ---------- validate ----------
const issues = [];
const fail = (msg) => issues.push(msg);

if (!fs.existsSync(REGISTRY_FILE)) {
  console.error(
    'validate-safety-claims: FAILED - registry missing. Run: node scripts/validate-safety-claims.mjs --init'
  );
  process.exit(1);
}
const registry = yamlLoad(fs.readFileSync(REGISTRY_FILE, 'utf8'));
const regProducts = (registry && registry.products) || {};

for (const id of Object.keys(regProducts))
  if (!recordIds.has(id)) fail(`registry lists product "${id}" which does not exist in products.ts`);

let published = 0;
let registered = 0;
for (const [id, found] of claimsByProduct) {
  const reg = regProducts[id];
  const regTokens = new Set(reg ? (reg.claims || []).map((c) => normalizeToken(c.token || '')) : []);
  for (const token of found.keys()) {
    published += 1;
    if (!reg) {
      fail(`product "${id}" publishes claim "${token}" but has no registry entry`);
      continue;
    }
    if (!regTokens.has(token)) fail(`product "${id}" publishes unregistered claim "${token}"`);
    else registered += 1;
  }
}

// registry integrity: claims must carry a known status + review status
const STATUSES = new Set(['supplier_claimed', 'verified', 'restricted']);
const REVIEWS = new Set(['pending', 'approved', 'expired']);
for (const [id, p] of Object.entries(regProducts)) {
  for (const c of p.claims || []) {
    if (!STATUSES.has(c.certification_status))
      fail(`registry "${id}" claim "${c.token}" has unknown certification_status "${c.certification_status}"`);
    if (!REVIEWS.has(c.review_status))
      fail(`registry "${id}" claim "${c.token}" has unknown review_status "${c.review_status}"`);
    if (c.certification_status === 'verified' && !c.certificate_number && !c.test_report)
      fail(`registry "${id}" claim "${c.token}" is verified but has no certificate_number/test_report`);
  }
}

const summary = `products with claims: ${claimsByProduct.size}, published claim instances: ${published}, matched to registry: ${registered}`;
if (issues.length) {
  console.error('validate-safety-claims: FAILED\n' + issues.map((i) => '  - ' + i).join('\n'));
  console.error('  ' + summary);
  process.exit(1);
}
console.log(`validate-safety-claims: PASS - ${summary}`);
