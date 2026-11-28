#!/usr/bin/env node
/**
 * scripts/r2-cleanup-stray.mjs
 *
 * Remove the stray duplicate R2 bucket (and its custom-domain binding) left in
 * a SECOND Cloudflare account during bring-up.
 *
 * Background: the assets custom domain was first connected in the wrong
 * account — an empty twin bucket `workvigor-assets` whose dashboard shows a
 * misleading "Active" domain while the live zone had no record at all. The
 * real binding now lives in the CI account (scripts/r2-connect-domain.mjs);
 * the stray account still holds the confusing empty twin.
 *
 * Safety rails — all of them hard failures:
 *   1. Refuses to touch the CI account (CLOUDFLARE_ACCOUNT_ID) — production.
 *   2. Refuses to delete a bucket that still contains objects.
 *   3. Requires --confirm <bucket-name> to match the bucket being deleted.
 *
 * Usage:
 *   node scripts/r2-cleanup-stray.mjs --plan
 *   node scripts/r2-cleanup-stray.mjs --apply --confirm workvigor-assets
 *
 * Environment:
 *   CLOUDFLARE_API_TOKEN     token valid for the STRAY account ("Workers R2
 *                            Storage Edit"). The deploy token only works when
 *                            it happens to cover that account too; otherwise
 *                            create a token in the stray account and expose it
 *                            as the CLOUDFLARE_STRAY_TOKEN secret.
 *   CF_STRAY_ACCOUNT_ID      required — the stray account to clean up.
 *   CLOUDFLARE_ACCOUNT_ID    required as the production guard: cleanup refuses
 *                            to run against this account.
 *   CF_BUCKET                default `workvigor-assets`
 *   CF_DOMAIN                default `assets.workvigor.com` (detached first)
 */

const API = 'https://api.cloudflare.com/client/v4';

const TOKEN = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
const GUARD_ACCOUNT = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
const STRAY_ACCOUNT = (process.env.CF_STRAY_ACCOUNT_ID || '').trim();
const BUCKET = (process.env.CF_BUCKET || 'workvigor-assets').trim();
const DOMAIN = (process.env.CF_DOMAIN || 'assets.workvigor.com').trim();

const args = process.argv.slice(2);
const MODE = args.includes('--apply') ? 'apply' : 'plan';
const confirmArg = args.find((a) => a === '--confirm' || a.startsWith('--confirm='));
let CONFIRM = '';
if (confirmArg) {
  CONFIRM = confirmArg.includes('=') ? confirmArg.slice('--confirm='.length) : args[args.indexOf(confirmArg) + 1] || '';
}

const say = (msg) => console.log(`[r2-cleanup] ${msg}`);
const warn = (msg) => console.log(`[r2-cleanup] WARN ${msg}`);

function fail(msg, detail) {
  console.error(`[r2-cleanup] ERROR ${msg}`);
  if (detail) console.error(typeof detail === 'string' ? detail : JSON.stringify(detail, null, 2));
  process.exit(1);
}

if (!TOKEN) fail('CLOUDFLARE_API_TOKEN is not set.');
if (!STRAY_ACCOUNT) fail('CF_STRAY_ACCOUNT_ID is not set (the stray account to clean up).');
if (!GUARD_ACCOUNT) fail('CLOUDFLARE_ACCOUNT_ID (the CI/production account) is required as a safety guard.');
if (STRAY_ACCOUNT === GUARD_ACCOUNT) {
  fail(
    `refusing: CF_STRAY_ACCOUNT_ID equals CLOUDFLARE_ACCOUNT_ID (${GUARD_ACCOUNT}). ` +
      'This script only cleans up a SECOND account; production is served from there.'
  );
}

async function api(method, pathname, body) {
  const res = await fetch(API + pathname, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

const errorLines = (json) =>
  (json?.errors || []).map((e) => `  ${e.code ?? ''} ${e.message ?? ''}`.replace(/\s+/g, ' ').trim()).join('\n');

const tokenHint =
  '\n  The token cannot see this account. Create a token IN the stray account ' +
  '(My Profile -> API Tokens -> Create Token -> Custom: Account -> Workers R2 Storage -> Edit, ' +
  'scoped to that account) and add it as the CLOUDFLARE_STRAY_TOKEN repository secret, then re-run.';

async function listBuckets() {
  const { status, json } = await api('GET', `/accounts/${STRAY_ACCOUNT}/r2/buckets`);
  if (status === 403 || status === 404 || !json?.success) {
    fail(`listing R2 buckets of account ${STRAY_ACCOUNT} failed (HTTP ${status})${tokenHint}`, errorLines(json));
  }
  const buckets = json.result?.buckets ?? json.result ?? [];
  return buckets;
}

const domainPath = () => `/accounts/${STRAY_ACCOUNT}/r2/buckets/${BUCKET}/domains/custom`;

async function listDomains() {
  const { status, json } = await api('GET', domainPath());
  if (!json?.success) fail(`listing custom domains of bucket "${BUCKET}" failed (HTTP ${status})`, errorLines(json));
  return json.result?.domains || [];
}

async function listObjects() {
  const { status, json } = await api('GET', `/accounts/${STRAY_ACCOUNT}/r2/buckets/${BUCKET}/objects?per_page=10`);
  if (!json?.success) fail(`listing objects of bucket "${BUCKET}" failed (HTTP ${status})`, errorLines(json));
  return json.result || [];
}

// --- inspect -------------------------------------------------------------

const buckets = await listBuckets();
const bucketNames = buckets.map((b) => b.name);
say(`account ${STRAY_ACCOUNT}: ${bucketNames.length} bucket(s): ${bucketNames.join(', ') || '(none)'}`);
if (!bucketNames.includes(BUCKET)) {
  say(`bucket "${BUCKET}" no longer exists in this account — nothing to clean up`);
  process.exit(0);
}

const objects = await listObjects();
if (objects.length) {
  fail(
    `refusing: bucket "${BUCKET}" in account ${STRAY_ACCOUNT} still holds ${objects.length}+ object(s) ` +
      `(first: ${objects[0].key}). Download anything you need first — this script only deletes empty buckets.`
  );
}
say(`bucket "${BUCKET}" is empty (no objects)`);

const domains = await listDomains();
say(`${domains.length} custom domain(s) on the bucket:`);
for (const d of domains) {
  say(`  - ${d.domain} enabled=${d.enabled} ownership=${d.status?.ownership ?? '?'} ssl=${d.status?.ssl ?? '?'}`);
}
const attached = domains.find((d) => d.domain === DOMAIN);

// --- plan ----------------------------------------------------------------

if (MODE === 'plan') {
  say('plan:');
  if (attached) say(`  1. detach custom domain ${DOMAIN} from bucket "${BUCKET}"`);
  else say(`  1. custom domain ${DOMAIN} is not attached (nothing to detach)`);
  say(`  2. delete empty bucket "${BUCKET}" from account ${STRAY_ACCOUNT}`);
  say(`re-run with --apply --confirm ${BUCKET} to execute`);
  process.exit(0);
}

// --- apply ---------------------------------------------------------------

if (CONFIRM !== BUCKET) {
  fail(`refusing: --confirm must be the exact bucket name ("${BUCKET}") — got "${CONFIRM}"`);
}

if (attached) {
  say(`detaching custom domain ${DOMAIN}...`);
  const detached = await api('DELETE', `${domainPath()}/${DOMAIN}`);
  if (!detached.json?.success) {
    fail(`detaching ${DOMAIN} failed (HTTP ${detached.status})`, errorLines(detached.json));
  }
  say(`detached: ${DOMAIN}`);
} else {
  say(`custom domain ${DOMAIN} not attached — skipping the detach`);
}

say(`deleting empty bucket "${BUCKET}" from account ${STRAY_ACCOUNT}...`);
const deleted = await api('DELETE', `/accounts/${STRAY_ACCOUNT}/r2/buckets/${BUCKET}`);
if (!deleted.json?.success) {
  fail(
    `deleting bucket "${BUCKET}" failed (HTTP ${deleted.status}) — ` +
      'R2 refuses to delete buckets that are not empty or still have configuration attached',
    errorLines(deleted.json)
  );
}

const after = await listBuckets();
if (after.some((b) => b.name === BUCKET)) {
  fail(`the API accepted the delete but bucket "${BUCKET}" is still listed — check the dashboard`);
}
say(
  `bucket "${BUCKET}" is gone; account ${STRAY_ACCOUNT} now holds: ${after.map((b) => b.name).join(', ') || '(none)'}`
);
warn('the live assets domain is served from the CI account and was not touched by this cleanup');
