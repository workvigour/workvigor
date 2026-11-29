#!/usr/bin/env node
/**
 * scripts/cloudflare-email-obfuscation.mjs
 *
 * Toggles the zone-level Cloudflare "Email Address Obfuscation" (Scrape
 * Shield) setting for workvigor.com.
 *
 * Why: with the setting on, Cloudflare rewrites every visible mailto/text
 * email in the HTML into `[email protected]` + a JS decoder. Users with JS
 * disabled, crawlers and AI clients see a placeholder instead of
 * info@workvigor.com. The brand wants the contact email in plain text, so the
 * setting is switched off through the Zone Settings API.
 *
 * Usage:
 *   node scripts/cloudflare-email-obfuscation.mjs --plan    # default: show the current setting, write nothing
 *   node scripts/cloudflare-email-obfuscation.mjs --apply   # set the setting to CF_EMAIL_OBFUSCATION (default off) and purge the zone cache
 *   node scripts/cloudflare-email-obfuscation.mjs --verify  # exit 1 unless the setting matches CF_EMAIL_OBFUSCATION
 *
 * Environment:
 *   CLOUDFLARE_API_TOKEN       required. Needs "Zone > Zone Settings > Edit";
 *                              the cache purge additionally uses "Zone > Cache Purge > Purge"
 *                              and is skipped with a warning when not permitted.
 *   CLOUDFLARE_ZONE_ID         optional. Resolved from CF_ZONE_NAME when unset.
 *   CF_ZONE_NAME               default `workvigor.com`
 *   CF_EMAIL_OBFUSCATION       target value, `off` (default) or `on`
 *
 * After --apply the edge cache may still serve the obfuscated HTML until it
 * expires, so the script purges everything when the setting changed.
 */

const API = 'https://api.cloudflare.com/client/v4';

const TOKEN = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
const ZONE_ID_ENV = (process.env.CLOUDFLARE_ZONE_ID || '').trim();
const ZONE_NAME = (process.env.CF_ZONE_NAME || 'workvigor.com').trim();
const TARGET = (process.env.CF_EMAIL_OBFUSCATION || 'off').trim().toLowerCase();

const SETTING = 'email_obfuscation';

const MODE = process.argv.includes('--apply') ? 'apply' : process.argv.includes('--verify') ? 'verify' : 'plan';

const say = (msg) => console.log(`[email-obf] ${msg}`);
const warn = (msg) => console.log(`[email-obf] WARN ${msg}`);

function fail(msg, detail) {
  console.error(`[email-obf] ERROR ${msg}`);
  if (detail) console.error(typeof detail === 'string' ? detail : JSON.stringify(detail, null, 2));
  process.exit(1);
}

if (!TOKEN) fail('CLOUDFLARE_API_TOKEN is not set (needs "Zone > Zone Settings > Edit").');
if (TARGET !== 'off' && TARGET !== 'on') fail(`CF_EMAIL_OBFUSCATION must be "off" or "on", got "${TARGET}".`);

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

async function readSetting(zoneId) {
  const { status, json } = await api('GET', `/zones/${zoneId}/settings/${SETTING}`);
  if (status === 403) {
    fail(
      'the token cannot read zone settings — add "Zone > Zone Settings > Edit" to CLOUDFLARE_API_TOKEN.',
      errorLines(json)
    );
  }
  if (!json?.success) fail(`reading the ${SETTING} setting failed (HTTP ${status})`, errorLines(json));
  const value = json.result?.value;
  const editable = json.result?.editable !== false;
  say(`current ${SETTING}: ${value}${editable ? '' : ' (NOT editable with this token)'}`);
  return { value, editable };
}

const zoneId = await resolveZoneId();
const current = await readSetting(zoneId);

const change = current.value === TARGET ? 'none' : 'update';

say(`plan: ${change}`);
say(`  setting: ${SETTING}`);
say(`  target:  ${TARGET}`);

if (MODE === 'plan') {
  console.log(JSON.stringify({ mode: 'plan', change, setting: SETTING, target: TARGET }, null, 2));
  process.exit(0);
}

if (MODE === 'verify') {
  if (change !== 'none') fail(`the setting is "${current.value}", expected "${TARGET}"`);
  say(`OK — ${SETTING} is already "${TARGET}"`);
  process.exit(0);
}

if (change === 'none') {
  say('OK — nothing to change');
  process.exit(0);
}

if (!current.editable) fail('the setting is not editable with this token — check its permissions.');

const response = await api('PATCH', `/zones/${zoneId}/settings/${SETTING}`, { value: TARGET });
if (!response.json?.success) {
  const hint = response.status === 403 ? '\n  The token needs "Zone > Zone Settings > Edit".' : '';
  fail(`writing the ${SETTING} setting failed (HTTP ${response.status})${hint}`, errorLines(response.json));
}

const after = await readSetting(zoneId);
if (after.value !== TARGET) fail(`the API accepted the write but the setting reads "${after.value}"`);
say(`applied: ${SETTING} = ${TARGET}`);

// Cached HTML still carries the obfuscated markup until it expires; purge so
// the plain-text email is served immediately. Warn-only on failure.
const purge = await api('POST', `/zones/${zoneId}/purge_cache`, { purge_everything: true });
if (purge.json?.success) {
  say('zone cache purged (purge_everything)');
} else {
  warn(
    `could not purge the zone cache (HTTP ${purge.status}) — cached pages may keep the obfuscated email until TTL expiry`,
    errorLines(purge.json)
  );
}

say('next: the live check in the workflow asserts plain info@workvigor.com on /contact/');
