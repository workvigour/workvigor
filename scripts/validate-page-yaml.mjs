// Validate every page-content YAML in src/data/pages (EN root files and {lang}/ locale
// files): parse with js-yaml, reject BOM / U+FFFD. Exits non-zero on failure.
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

const files = [];
walk(PAGES, files);

let fail = 0;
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
    yaml.load(raw);
  } catch (e) {
    console.error('YAML FAIL:', rel, e.message);
    fail++;
  }
}

console.log(fail === 0 ? `OK: ${files.length} page YAMLs valid` : `FAILURES: ${fail}`);
process.exit(fail === 0 ? 0 : 1);
