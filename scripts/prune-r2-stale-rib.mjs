// Delete stale R2 objects under images/workvigor/products/rib/.
//
// Two ways a key becomes stale:
//   1. Default sweep: the model folder still exists in
//      public/images/workvigor/products/rib/ but the file itself is gone from the
//      repo (old photos replaced by newer batches).
//   2. Explicit request: the model folder was deleted from the repo entirely
//      (discontinued product). Pass --models=<folder,...> to allow pruning
//      folders that no longer exist locally; every object under them is stale.
//
// Safe by default: prints what it would delete. Pass --delete to remove.
//
// Usage:
//   node scripts/prune-r2-stale-rib.mjs
//   node scripts/prune-r2-stale-rib.mjs --delete
//   node scripts/prune-r2-stale-rib.mjs --models=ap330,vr260 --delete
//   node scripts/prune-r2-stale-rib.mjs --models=ex7,ex9 --delete
//   node scripts/prune-r2-stale-rib.mjs --extra=public/images/workvigor/products/rib/foo.webp --delete
//
// --extra accepts repo-style paths (public/...) or bare R2 keys and always
// deletes them, which covers root-level legacy files that have no model folder.
//
// Requires CLOUDFLARE_API_TOKEN (Workers R2 Storage: Edit) and
// CLOUDFLARE_ACCOUNT_ID.

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('public/images/workvigor/products/rib');
const BUCKET = 'workvigor-assets';
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || '2ac0f11c5362bbba3a7b34693dd56ba4';
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const PREFIX = 'images/workvigor/products/rib/';
const DELETE = process.argv.includes('--delete');
const MODELS = (process.argv.find((a) => a.startsWith('--models='))?.slice(9) ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const EXTRA = (process.argv.find((a) => a.startsWith('--extra='))?.slice(8) ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
  .map((key) => {
    let k = key.replace(/^\/+/, '');
    if (k.startsWith('public/')) k = k.slice('public/'.length);
    return k;
  });

if (!TOKEN) {
  console.error('CLOUDFLARE_API_TOKEN is not set.');
  process.exit(1);
}

// Guard against the workflow form being filled in the wrong field: "false" typed
// into `models` (instead of `dry_run`) used to make the run a silent no-op.
const bogus = MODELS.filter((m) => /^(true|false|yes|no|on|off)$/i.test(m));
if (bogus.length) {
  console.error(
    `--models got ${bogus.join(',')} — that looks like a boolean flag, not a model folder.\n` +
      'Put false in the `dry_run` input and the folder names (e.g. ex7,ex9) in `models`.'
  );
  process.exit(1);
}

const auth = { Authorization: `Bearer ${TOKEN}` };
const api = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/r2/buckets/${BUCKET}/objects`;

const localModels = new Set(
  fs
    .readdirSync(ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
);

if (localModels.size === 0) {
  console.error(`No model folders under ${ROOT}; aborting.`);
  process.exit(1);
}

async function listAll() {
  const keys = [];
  let cursor;
  do {
    const params = new URLSearchParams({ prefix: PREFIX, per_page: '1000' });
    if (cursor) params.set('cursor', cursor);
    const res = await fetch(`${api}?${params}`, { headers: auth });
    const data = await res.json();
    if (!data.success) throw new Error(JSON.stringify(data.errors));
    for (const obj of data.result) keys.push(obj.key);
    cursor = data.result_info?.cursor;
  } while (cursor);
  return keys;
}

const keys = await listAll();
console.log(`R2 objects under ${PREFIX}: ${keys.length}`);

const bucketModels = new Set(keys.map((k) => k.slice(PREFIX.length).split('/')[0]));
if (MODELS.length) {
  const unknown = MODELS.filter((m) => !bucketModels.has(m));
  if (unknown.length) console.warn(`warning: no R2 objects under models: ${unknown.join(',')}`);
  const unmatchedExtra = EXTRA.filter((k) => !keys.includes(k));
  if (unmatchedExtra.length) console.warn(`warning: extra keys not found in R2: ${unmatchedExtra.join(',')}`);
}

const stale = keys.filter((key) => {
  const rel = key.slice(PREFIX.length);
  const seg = rel.split('/');
  if (seg.length < 2) return false;
  const model = seg[0];
  // With --models the run is scoped to the named folders (which may already be
  // gone from the repo). Without it, only folders still present locally count,
  // so a partial checkout can never mass-delete a whole model.
  if (MODELS.length) {
    if (!MODELS.includes(model)) return false;
  } else if (!localModels.has(model)) {
    return false;
  }
  return !fs.existsSync(path.join(ROOT, model, seg.slice(1).join('/')));
});

for (const key of EXTRA) {
  if (keys.includes(key) && !stale.includes(key)) stale.push(key);
}

const perModel = {};
for (const key of stale) {
  const m = key.slice(PREFIX.length).split('/')[0];
  perModel[m] = (perModel[m] ?? 0) + 1;
}

console.log(`stale objects: ${stale.length}`);
console.log(
  Object.entries(perModel)
    .sort()
    .map(([m, n]) => `${m}=${n}`)
    .join(' ')
);
console.log(stale.slice(0, 20).join('\n'));

if (!DELETE) {
  console.log('\nDRY RUN — re-run with --delete to remove these objects.');
  process.exit(0);
}

let idx = 0;
let ok = 0;
const failures = [];
async function worker() {
  while (idx < stale.length) {
    const key = stale[idx++];
    const res = await fetch(`${api}/${encodeURIComponent(key)}`, { method: 'DELETE', headers: auth });
    const data = await res.json().catch(() => ({ success: false, errors: ['non-json response'] }));
    if (data.success) {
      ok++;
      if (ok % 25 === 0) console.log(`  deleted ${ok}/${stale.length}`);
    } else {
      failures.push(`${key} :: ${JSON.stringify(data.errors)}`);
    }
  }
}

await Promise.all(Array.from({ length: Math.min(8, stale.length) }, () => worker()));
console.log(`deleted ${ok}/${stale.length}, failures ${failures.length}`);
if (failures.length) {
  console.log(failures.slice(0, 20).join('\n'));
  process.exit(1);
}
