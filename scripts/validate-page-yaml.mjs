// Validate every page-content YAML in src/data/pages (EN root files and {lang}/ locale
// files): parse with js-yaml, reject BOM / U+FFFD, and deep-compare each locale file's
// key structure against its EN counterpart (same key sets, same array lengths).
// Exits non-zero on failure.
import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';

const ROOT = path.resolve(import.meta.dirname, '..');
const PAGES = path.join(ROOT, 'src', 'data', 'pages');

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.yaml')) out.push(full);
  }
}

// Key-structure skeleton of a parsed YAML tree: nested key names plus array lengths.
function skeleton(node) {
  if (Array.isArray(node)) return { __len: node.length };
  if (node && typeof node === 'object') {
    const out = {};
    for (const k of Object.keys(node)) out[k] = skeleton(node[k]);
    return out;
  }
  return null; // scalar
}

function compareSkeleton(en, locale, label, errors) {
  if (en === null || locale === null) return; // scalars on either side
  if (en.__len !== undefined) {
    if (locale.__len !== en.__len) {
      errors.push(`${label}: array length ${locale.__len} != EN ${en.__len}`);
    }
    return;
  }
  const enKeys = Object.keys(en);
  const locKeys = Object.keys(locale);
  for (const k of enKeys) {
    if (!(k in locale)) {
      errors.push(`${label}: missing key '${k}'`);
      continue;
    }
    if (en[k] && locale[k] && typeof en[k] === 'object' && typeof locale[k] === 'object') {
      compareSkeleton(en[k], locale[k], `${label}.${k}`, errors);
    }
  }
  for (const k of locKeys) {
    if (!(k in en)) errors.push(`${label}: unexpected key '${k}'`);
  }
}

const files = [];
walk(PAGES, files);

let fail = 0;
const parsed = new Map();

for (const f of files) {
  const rel = path.relative(ROOT, f);
  const raw = fs.readFileSync(f, 'utf8');
  if (raw.includes('\uFFFD')) {
    console.error('FFFD:', rel);
    fail++;
  }
  if (raw.charCodeAt(0) === 0xfeff) {
    console.error('BOM:', rel);
    fail++;
  }
  try {
    parsed.set(f, yaml.load(raw));
  } catch (e) {
    console.error('YAML FAIL:', rel, e.message);
    fail++;
  }
}

// Structural comparison: src/data/pages/{lang}/{name}.yaml vs src/data/pages/{name}.yaml
for (const [f, data] of parsed) {
  const rel = path.relative(PAGES, f).replace(/\\/g, '/');
  if (!rel.includes('/')) continue; // EN root file
  const parts = rel.split('/');
  const name = parts[parts.length - 1];
  const enPath = path.join(PAGES, name);
  if (!fs.existsSync(enPath)) {
    console.error('NO EN COUNTERPART:', rel);
    fail++;
    continue;
  }
  const enData = parsed.get(enPath) ?? yaml.load(fs.readFileSync(enPath, 'utf8'));
  const errors = [];
  compareSkeleton(skeleton(enData), skeleton(data), rel, errors);
  for (const e of errors) {
    console.error('STRUCT:', e);
    fail++;
  }
}

console.log(fail === 0 ? `OK: ${files.length} page YAMLs valid` : `FAILURES: ${fail}`);
process.exit(fail === 0 ? 0 : 1);
