#!/usr/bin/env node
/**
 * scripts/r2-connect-domain.mjs
 *
 * Attach the assets custom domain to the workvigor-assets R2 bucket through
 * the R2 custom domains API, in the account CI deploys to.
 *
 * Why: R2 custom domains have no wrangler command, and the dashboard flow
 * depends on being logged into the exact account that owns BOTH the zone and
 * the bucket. That bit us during bring-up: the domain was connected in a
 * second Cloudflare account (empty bucket, no live zone), showed "Active" in
 * that account's dashboard, while the authoritative nameservers had no record
 * at all — every image on the site was broken with no build failure.
 *
 * The script therefore never guesses: it resolves the zone by name, refuses to
 * continue unless the zone lives in CLOUDFLARE_ACCOUNT_ID, attaches the domain
 * to the bucket (idempotent), makes sure the proxied CNAME exists, waits for
 * ownership + ssl to report active, and probes a real object.
 *
 * Usage:
 *   node scripts/r2-connect-domain.mjs --plan    # default: show state, write nothing
 *   node scripts/r2-connect-domain.mjs --apply   # attach + ensure DNS + wait for active
 *   node scripts/r2-connect-domain.mjs --verify  # exit 1 unless attached, active and serving
 *
 * Environment:
 *   CLOUDFLARE_API_TOKEN   required. Needs "Workers R2 Storage Edit" (attach),
 *                          "Zone > Zone > Read" (resolve the zone id), and
 *                          "Zone > DNS > Edit" (only used when the attach call
 *                          does not create the DNS record by itself).
 *   CLOUDFLARE_ACCOUNT_ID  required. The account CI deploys to — must own the
 *                          zone AND the bucket.
 *   CLOUDFLARE_ZONE_ID     optional. Fallback when the token cannot list zones.
 *   CF_ZONE_NAME           default `workvigor.com`
 *   CF_DOMAIN              default `assets.workvigor.com`
 *   CF_BUCKET              default `workvigor-assets`
 *   CF_PROBE_PATH          default `/images/workvigor/products/comfort-knit-t-shirt-1.webp`
 */

const API = 'https://api.cloudflare.com/client/v4';

const TOKEN = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
const ACCOUNT_ID = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
const ZONE_ID_ENV = (process.env.CLOUDFLARE_ZONE_ID || '').trim();
const ZONE_NAME = (process.env.CF_ZONE_NAME || 'workvigor.com').trim();
const DOMAIN = (process.env.CF_DOMAIN || 'assets.workvigor.com').trim();
const BUCKET = (process.env.CF_BUCKET || 'workvigor-assets').trim();
const PROBE_PATH = (process.env.CF_PROBE_PATH || '/images/workvigor/products/comfort-knit-t-shirt-1.webp').trim();

const MODE = process.argv.includes('--apply') ? 'apply' : process.argv.includes('--verify') ? 'verify' : 'plan';

const say = (msg) => console.log(`[r2-domain] ${msg}`);
const warn = (msg) => console.log(`[r2-domain] WARN ${msg}`);

function fail(msg, detail) {
  console.error(`[r2-domain] ERROR ${msg}`);
  if (detail) console.error(typeof detail === 'string' ? detail : JSON.stringify(detail, null, 2));
  process.exit(1);
}

if (!TOKEN || !ACCOUNT_ID) {
  fail('CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are both required.');
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

/**
 * Resolve the zone by name and REQUIRE it to live in CLOUDFLARE_ACCOUNT_ID.
 * A zone of the same name in a different account is exactly the trap this
 * script exists to avoid, so it is a hard error, not a warning.
 */
async function resolveZoneId() {
  if (ZONE_ID_ENV) {
    say(`zone id from CLOUDFLARE_ZONE_ID: ${ZONE_ID_ENV}`);
    return ZONE_ID_ENV;
  }
  const { status, json } = await api('GET', `/zones?name=${encodeURIComponent(ZONE_NAME)}`);
  // 6003 = malformed/invalid Authorization header, 9109 = invalid access token,
  // 10000 = authentication error: all of them mean the secret itself is wrong.
  const authCodes = new Set([6003, 9109, 10000]);
  const tokenRejected = status === 401 || (json?.errors || []).some((e) => authCodes.has(e.code));
  if (tokenRejected) {
    fail(`Cloudflare rejected CLOUDFLARE_API_TOKEN (HTTP ${status}) — rotate the secret`, errorLines(json));
  }
  if (status === 403) {
    fail(
      `cannot list zones — the token needs "Zone > Zone > Read", or set the CLOUDFLARE_ZONE_ID secret.`,
      errorLines(json)
    );
  }
  const zones = json?.result || [];
  const mine = zones.filter((z) => z.account?.id === ACCOUNT_ID);
  if (!mine.length) {
    if (zones.length) {
      const elsewhere = zones
        .map((z) => `${z.name} in account ${z.account?.id} (${z.account?.name || 'unnamed'})`)
        .join('; ');
      fail(
        `zone "${ZONE_NAME}" exists but NOT in account ${ACCOUNT_ID} (found: ${elsewhere}). ` +
          'R2 custom domains require zone and bucket in the SAME account — check which account ' +
          'CLOUDFLARE_ACCOUNT_ID points to and which one holds the bucket.'
      );
    }
    fail(`zone "${ZONE_NAME}" not found for this token`, errorLines(json));
  }
  say(`zone id resolved: ${mine[0].id} (${mine[0].name}, account ${mine[0].account?.name || ACCOUNT_ID})`);
  return mine[0].id;
}

async function listDomains() {
  const { status, json } = await api('GET', `/accounts/${ACCOUNT_ID}/r2/buckets/${BUCKET}/domains/custom`);
  if (status === 403) {
    fail(
      'the token cannot read R2 custom domains — add "Workers R2 Storage Edit" to CLOUDFLARE_API_TOKEN.',
      errorLines(json)
    );
  }
  if (!json?.success) fail(`listing custom domains of bucket "${BUCKET}" failed (HTTP ${status})`, errorLines(json));
  return json.result?.domains || [];
}

const printDomains = (domains) => {
  say(`${domains.length} custom domain(s) on bucket "${BUCKET}":`);
  for (const d of domains) {
    say(
      `  - ${d.domain} enabled=${d.enabled} ownership=${d.status?.ownership ?? '?'} ` +
        `ssl=${d.status?.ssl ?? '?'} zone=${d.zoneName ?? '?'}`
    );
  }
};

/**
 * The dashboard flow adds a proxied CNAME for the custom domain; the API
 * attach may or may not do it. Create it when missing so ownership can
 * activate — for a proxied record the edge routes by hostname, and
 * <account>.r2.cloudflarestorage.com is the canonical target.
 */
async function ensureDnsRecord(zoneId) {
  const { status, json } = await api('GET', `/zones/${zoneId}/dns_records?name=${encodeURIComponent(DOMAIN)}`);
  if (status === 403) {
    warn('skipped the DNS record check (token lacks "Zone > DNS > Read")');
    return;
  }
  if (!json?.success) {
    warn(`skipped the DNS record check: ${errorLines(json)}`);
    return;
  }
  const records = json.result || [];
  if (records.length) {
    for (const r of records) say(`dns ${DOMAIN}: ${r.type} ${r.content} proxied=${r.proxied}`);
    return;
  }
  say(`no DNS record for ${DOMAIN} — creating the proxied CNAME`);
  const created = await api('POST', `/zones/${zoneId}/dns_records`, {
    type: 'CNAME',
    name: DOMAIN,
    content: `${ACCOUNT_ID}.r2.cloudflarestorage.com`,
    proxied: true,
  });
  if (!created.json?.success) {
    const hint = created.status === 403 ? '\n  The token needs "Zone > DNS > Edit".' : '';
    fail(`creating the ${DOMAIN} DNS record failed (HTTP ${created.status})${hint}`, errorLines(created.json));
  }
  say(`created: CNAME ${DOMAIN} -> ${ACCOUNT_ID}.r2.cloudflarestorage.com (proxied)`);
}

async function waitForActive(timeoutMs = 180000, intervalMs = 6000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const domains = await listDomains();
    const d = domains.find((x) => x.domain === DOMAIN);
    if (!d) fail(`"${DOMAIN}" disappeared from the bucket's custom domains`);
    say(`status: ownership=${d.status?.ownership ?? '?'} ssl=${d.status?.ssl ?? '?'}`);
    if (d.status?.ownership === 'active' && d.status?.ssl === 'active') return d;
    if (Date.now() > deadline) return d;
    await sleep(intervalMs);
  }
}

/** Fetch the probe object over the custom domain. 200 = the bucket is serving. */
async function probe(retries = 6, delayMs = 10000) {
  const url = `https://${DOMAIN}${PROBE_PATH}`;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { redirect: 'manual' });
      if (res.status === 200) {
        say(`probe OK: HTTP 200 ${url}`);
        return true;
      }
      warn(`probe attempt ${attempt}: HTTP ${res.status} ${url}`);
    } catch (error) {
      warn(`probe attempt ${attempt}: ${String(error && error.message ? error.message : error)} ${url}`);
    }
    if (attempt < retries) await sleep(delayMs);
  }
  return false;
}

const zoneId = await resolveZoneId();
const domains = await listDomains();
printDomains(domains);
const existing = domains.find((x) => x.domain === DOMAIN);

if (MODE === 'plan') {
  say(
    existing
      ? 'plan: nothing to attach — the domain is already on the bucket; apply would ensure DNS + wait for active'
      : `plan: attach ${DOMAIN} to bucket "${BUCKET}" (zone ${ZONE_NAME}, account ${ACCOUNT_ID})`
  );
  process.exit(0);
}

if (MODE === 'verify') {
  if (!existing) fail(`"${DOMAIN}" is not attached to bucket "${BUCKET}"`);
  if (existing.enabled === false) fail(`"${DOMAIN}" is attached but public access is disabled`);
  if (existing.status?.ownership !== 'active' || existing.status?.ssl !== 'active') {
    fail(
      `"${DOMAIN}" is not active (ownership=${existing.status?.ownership}, ssl=${existing.status?.ssl}) — ` +
        're-run with --apply, or use "Retry connection" in the dashboard'
    );
  }
  await ensureDnsRecord(zoneId);
  if (!(await probe())) fail(`${DOMAIN} did not serve the probe object (${PROBE_PATH})`);
  say('OK — the custom domain is attached, active, and serving the bucket');
  process.exit(0);
}

// apply
if (!existing) {
  say(`attaching ${DOMAIN} to bucket "${BUCKET}"...`);
  const created = await api('POST', `/accounts/${ACCOUNT_ID}/r2/buckets/${BUCKET}/domains/custom`, {
    domain: DOMAIN,
    enabled: true,
    zoneId,
  });
  if (!created.json?.success) {
    const hint = created.status === 403 ? '\n  The token needs "Workers R2 Storage Edit".' : '';
    fail(`attaching the custom domain failed (HTTP ${created.status})${hint}`, errorLines(created.json));
  }
  say(`attached: ${DOMAIN} (zone ${zoneId})`);
} else {
  say('already attached — nothing to do');
  if (existing.enabled === false) {
    say('public access is disabled — re-enabling...');
    const enabled = await api('PUT', `/accounts/${ACCOUNT_ID}/r2/buckets/${BUCKET}/domains/custom/${DOMAIN}`, {
      enabled: true,
    });
    if (!enabled.json?.success) {
      fail(`re-enabling the custom domain failed (HTTP ${enabled.status})`, errorLines(enabled.json));
    }
  }
}

await ensureDnsRecord(zoneId);
const final = await waitForActive();
if (final.status?.ownership !== 'active' || final.status?.ssl !== 'active') {
  warn(
    `still not active after waiting (ownership=${final.status?.ownership}, ssl=${final.status?.ssl}) — ` +
      "check the bucket's Custom Domains in the dashboard (Retry connection) and re-run --verify later"
  );
} else {
  say('the custom domain is active');
}

if (await probe()) {
  say('done — the custom domain serves the bucket');
} else {
  warn(
    `the probe object did not answer 200 yet (${DOMAIN}${PROBE_PATH}) — public DNS may lag a few ` +
      'minutes behind the zone; the workflow assert step gates this'
  );
}
