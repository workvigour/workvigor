#!/usr/bin/env node
/**
 * scripts/cloudflare-www-redirect.mjs
 *
 * Declarative `www -> apex` 301 for the Cloudflare zone, applied through the
 * Rulesets API (Redirect Rules, phase `http_request_dynamic_redirect`).
 *
 * Why: www.workvigor.com serves the Pages project directly, so the same pages
 * answer on two hostnames. That splits the edge cache (half the hit rate, twice
 * the origin load — www absorbed 8.5k of the 11.3k 504s) and duplicates every
 * URL for crawlers. A single 301 rule collapses www into the apex, keeping the
 * path and the query string.
 *
 * The rule is identified by its stable `ref` (`www_to_apex`), so re-running the
 * script updates it in place instead of piling up duplicates. Other redirect
 * rules in the same phase are preserved verbatim.
 *
 * Usage:
 *   node scripts/cloudflare-www-redirect.mjs --plan    # default: print the diff, write nothing
 *   node scripts/cloudflare-www-redirect.mjs --apply   # create/update the rule
 *   node scripts/cloudflare-www-redirect.mjs --verify  # exit 1 unless the rule is already live
 *
 * Environment:
 *   CLOUDFLARE_API_TOKEN  required. Needs "Zone > Single Redirect > Edit"; the DNS
 *                         proxy check additionally uses "Zone > DNS > Read" and is
 *                         skipped when the token cannot read DNS records.
 *   CLOUDFLARE_ZONE_ID    optional. Resolved from CF_ZONE_NAME when unset.
 *   CF_ZONE_NAME          default `workvigor.com`
 *   CF_APEX_HOST          default `workvigor.com`
 *   CF_WWW_HOST           default `www.workvigor.com`
 *
 * Single Redirects only run for hostnames that are proxied by Cloudflare, so the
 * script reports the www DNS record and warns when it is grey-clouded.
 */

const API = 'https://api.cloudflare.com/client/v4';

const TOKEN = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
const ZONE_ID_ENV = (process.env.CLOUDFLARE_ZONE_ID || '').trim();
const ZONE_NAME = (process.env.CF_ZONE_NAME || 'workvigor.com').trim();
const APEX = (process.env.CF_APEX_HOST || 'workvigor.com').trim();
const WWW = (process.env.CF_WWW_HOST || 'www.workvigor.com').trim();

const PHASE = 'http_request_dynamic_redirect';
const RULE_REF = 'www_to_apex';
const RULESET_NAME = 'workvigor redirects';

const MODE = process.argv.includes('--apply') ? 'apply' : process.argv.includes('--verify') ? 'verify' : 'plan';

const say = (msg) => console.log(`[www-redirect] ${msg}`);
const warn = (msg) => console.log(`[www-redirect] WARN ${msg}`);

function fail(msg, detail) {
  console.error(`[www-redirect] ERROR ${msg}`);
  if (detail) console.error(typeof detail === 'string' ? detail : JSON.stringify(detail, null, 2));
  process.exit(1);
}

if (!TOKEN) fail('CLOUDFLARE_API_TOKEN is not set (needs "Zone > Single Redirect > Edit").');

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
  const zone = json?.result?.[0];
  if (!zone) fail(`zone "${ZONE_NAME}" not found for this token`, errorLines(json));
  say(`zone id resolved: ${zone.id} (${zone.name})`);
  return zone.id;
}

/** Single Redirects only fire on proxied hostnames; report the www record. */
async function checkWwwProxied(zoneId) {
  const { status, json } = await api('GET', `/zones/${zoneId}/dns_records?name=${encodeURIComponent(WWW)}`);
  if (status === 403) {
    warn('skipped the DNS proxy check (token lacks "Zone > DNS > Read")');
    return null;
  }
  if (!json?.success) {
    warn(`skipped the DNS proxy check: ${errorLines(json)}`);
    return null;
  }
  const records = json.result || [];
  if (!records.length) {
    warn(`${WWW} has no DNS record in this zone — the redirect rule would never match`);
    return false;
  }
  for (const r of records) say(`dns ${WWW}: ${r.type} ${r.content} proxied=${r.proxied}`);
  const proxied = records.some((r) => r.proxied);
  if (!proxied) {
    warn(
      `${WWW} is DNS-only (grey cloud). Single Redirects only run on proxied hostnames — ` +
        'switch that record to proxied before relying on this rule.'
    );
  }
  return proxied;
}

async function readEntrypoint(zoneId) {
  const { status, json } = await api('GET', `/zones/${zoneId}/rulesets/phases/${PHASE}/entrypoint`);
  if (status === 404) {
    say('entrypoint: HTTP 404 (no redirect rules yet) — 0 rule(s)');
    return { exists: false, rules: [] };
  }
  if (status === 403) {
    fail(
      'the token cannot read zone rulesets — add "Zone > Single Redirect > Edit" ' +
        '(API name: Dynamic URL Redirects Write) to CLOUDFLARE_API_TOKEN.',
      errorLines(json)
    );
  }
  if (!json?.success) fail(`reading the ${PHASE} entrypoint failed (HTTP ${status})`, errorLines(json));
  const rules = json.result?.rules || [];
  say(`entrypoint: HTTP ${status}${status === 404 ? ' (no redirect rules yet)' : ''} — ${rules.length} rule(s)`);
  return { exists: true, rulesetId: json.result?.id ?? null, rules };
}

const DESIRED = {
  ref: RULE_REF,
  description: `${WWW} -> ${APEX} (301), path and query preserved`,
  expression: `(http.host eq "${WWW}")`,
  action: 'redirect',
  enabled: true,
  action_parameters: {
    from_value: {
      status_code: 301,
      target_url: { expression: `concat("https://${APEX}", http.request.uri.path)` },
      preserve_query_string: true,
    },
  },
};

/** The fields we own, normalised so a cosmetic API echo never looks like drift. */
const shape = (rule) => ({
  ref: rule.ref ?? null,
  expression: String(rule.expression ?? '')
    .replace(/\s+/g, ' ')
    .trim(),
  action: rule.action ?? null,
  enabled: rule.enabled !== false,
  status: rule.action_parameters?.from_value?.status_code ?? null,
  target:
    rule.action_parameters?.from_value?.target_url?.expression ??
    rule.action_parameters?.from_value?.target_url?.value ??
    null,
  preserve: rule.action_parameters?.from_value?.preserve_query_string === true,
});

const sameRule = (a, b) => JSON.stringify(shape(a)) === JSON.stringify(shape(b));

/** Rules read back from the API carry volatile fields; PUT only needs these. */
const writable = (rule) => {
  const out = {
    action: rule.action,
    expression: rule.expression,
    enabled: rule.enabled !== false,
  };
  if (rule.ref) out.ref = rule.ref;
  if (rule.description) out.description = rule.description;
  if (rule.action_parameters) out.action_parameters = rule.action_parameters;
  return out;
};

const zoneId = await resolveZoneId();
const proxied = await checkWwwProxied(zoneId);
const current = await readEntrypoint(zoneId);

const index = current.rules.findIndex((r) => r.ref === RULE_REF);
const others = current.rules.filter((_, i) => i !== index);
const conflicts = others.filter((r) => String(r.expression || '').includes(WWW));

say(`${current.rules.length} rule(s) already in the ${PHASE} phase`);
for (const r of current.rules) {
  say(`  - [${r.ref || 'no-ref'}] ${r.action} ${r.expression} ${r.enabled === false ? '(disabled)' : ''}`.trim());
}

let change = 'create';
if (index !== -1) change = sameRule(current.rules[index], DESIRED) ? 'none' : 'update';

say(`plan: ${change}`);
say(`  rule ref: ${RULE_REF}`);
say(`  when:     ${DESIRED.expression}`);
say(`  then:     301 -> ${APEX}<original path>, query preserved`);

for (const c of conflicts) {
  warn(`another rule also matches ${WWW}: [${c.ref || 'no-ref'}] ${c.expression} — it may shadow this one`);
}

if (MODE === 'plan') {
  console.log(JSON.stringify({ mode: 'plan', change, rule: writable(DESIRED) }, null, 2));
  if (conflicts.length) say('re-run with --apply after resolving the conflicting rule above');
  process.exit(0);
}

if (MODE === 'verify') {
  if (proxied === false) fail(`${WWW} is not proxied, so the redirect rule cannot be live`);
  if (change !== 'none') fail(`the rule is ${change === 'create' ? 'missing' : 'out of date'} in Cloudflare`);
  if (conflicts.length) fail(`${conflicts.length} other rule(s) also match ${WWW}`);
  say('OK — the www -> apex 301 rule is present and matches this script');
  process.exit(0);
}

if (conflicts.length) {
  fail(
    `refusing to apply: ${conflicts.length} other rule(s) also match ${WWW}. ` +
      'Delete or disable them first, otherwise the redirect is shadowed.'
  );
}

if (change === 'none') {
  say('OK — nothing to change');
  process.exit(0);
}

let response;
if (change === 'create') {
  response = await api('POST', `/zones/${zoneId}/rulesets`, {
    name: RULESET_NAME,
    kind: 'zone',
    phase: PHASE,
    rules: [writable(DESIRED)],
  });
} else {
  const rules = current.rules.map((rule, i) => (i === index ? writable(DESIRED) : writable(rule)));
  response = await api('PUT', `/zones/${zoneId}/rulesets/phases/${PHASE}/entrypoint`, { rules });
}

if (!response.json?.success) {
  const hint =
    response.status === 403 ? '\n  The token needs "Zone > Single Redirect > Edit" (Dynamic URL Redirects Write).' : '';
  fail(`writing the rule failed (HTTP ${response.status})${hint}`, errorLines(response.json));
}

const after = await readEntrypoint(zoneId);
const stored = after.rules.find((r) => r.ref === RULE_REF);
if (!stored) fail('the API accepted the write but the rule is not in the ruleset — check the zone ruleset');
if (!sameRule(stored, DESIRED))
  fail('the stored rule does not match the desired definition', JSON.stringify(shape(stored)));

say(`applied: ${change} (ruleset ${after.rulesetId || 'unknown'}, ${after.rules.length} rule(s) total)`);
say(`next: curl -sI https://${WWW}/de/contact/ -> 301 https://${APEX}/de/contact/`);
