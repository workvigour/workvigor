#!/usr/bin/env node
/**
 * check-translations.mjs
 *
 * Self-check: audit all enabled languages for untranslated UI strings and
 * TODO placeholders.
 *
 * Architecture notes:
 *  - The enabled locale list comes from src/data/site/languages.yaml.
 *  - UI strings live in src/data/site/i18n-config.json (source of truth).
 *    generate-data-json.mjs copies it to public/data/i18n-config.json and
 *    _gen-uiall.cjs builds src/i18n/generated/ui-all.ts from that copy.
 *  - Navigation is a single navigation.yaml whose labels are localized at
 *    render time via the navTextMap in src/components/widgets/Header.astro.
 *  - Localized page content ships through src/i18n/generated/ modules;
 *    untranslated non-EN pages fold to their EN canonical at build time
 *    (scripts/fold-untranslated-canonical.mjs). Per-language config files,
 *    page YAML and product-text blocks are no longer part of the
 *    architecture and are intentionally not checked here.
 *
 * Usage:
 *   node scripts/check-translations.mjs
 *   node scripts/check-translations.mjs --json
 *   node scripts/check-translations.mjs --fail
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { globSync } from 'glob';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const issues = [];
const warns = [];

function ok(m) {
  if (!process.argv.includes('--json')) console.log('  [OK] ' + m);
}
function fail(m) {
  issues.push(m);
  if (!process.argv.includes('--json')) console.log('  [FAIL] ' + m);
}
function warn(m) {
  warns.push(m);
  if (!process.argv.includes('--json')) console.log('  [WARN] ' + m);
}

function read(p) {
  try {
    return fs.readFileSync(path.resolve(ROOT, p), 'utf-8');
  } catch {
    return '';
  }
}

function loadLocales() {
  const yaml = read('src/data/site/languages.yaml');
  const codes = [...yaml.matchAll(/locale:\s*(\w+)/g)].map((m) => m[1].toLowerCase());
  const enabled = [...yaml.matchAll(/enabled:\s*(true|false)/g)].map((m) => m[1] === 'true');
  const locales = codes.filter((_, i) => enabled[i]);
  if (locales.length === 0) fail('Could not parse languages.yaml locales');
  return locales;
}

// ── 1. UI string coverage (every locale in languages.yaml has an i18n-config block) ──
function checkLocaleCoverage(locales) {
  const ui = JSON.parse(read('src/data/site/i18n-config.json') || '{}');
  const missingBlock = locales.filter((l) => !(l in ui));
  const orphanBlocks = Object.keys(ui).filter((l) => !locales.includes(l));
  if (missingBlock.length) fail('i18n-config.json has no block for enabled locale(s): ' + missingBlock.join(', '));
  if (orphanBlocks.length) fail('i18n-config.json has block(s) for non-enabled locale(s): ' + orphanBlocks.join(', '));
  if (missingBlock.length === 0 && orphanBlocks.length === 0)
    ok('i18n-config.json covers exactly the ' + locales.length + ' enabled locales');
  return ui;
}

// ── 2. Navigation (nav.* key coverage per locale) ──
function checkNav(locales, ui) {
  const header = read('src/components/widgets/Header.astro');
  // navTextMap entries may use quoted or bare keys:  Men: 'nav.men',  /  'Shop All': 'nav.allProducts',
  const navTextMap = [...header.matchAll(/(?:'([^']+)'|([A-Za-z][\w &]*)):\s*'((?:nav|cta)\.[^']+)'/g)].map(
    (m) => m[3]
  );
  const navKeys = [...new Set(navTextMap)];
  if (navKeys.length === 0) {
    fail('Could not parse navTextMap from Header.astro');
    return;
  }
  let missingTotal = 0;
  for (const l of locales) {
    const o = ui[l] || {};
    const missing = navKeys.filter((k) => !(k in o));
    if (missing.length) {
      fail('Navigation keys missing for ' + l + ': ' + missing.join(', '));
      missingTotal += missing.length;
    }
  }
  if (missingTotal === 0) ok('Navigation: ' + navKeys.length + ' nav keys x ' + locales.length + ' languages complete');
}

// ── 3. TODO placeholders in YAML data files ──
function checkTodos() {
  const yamlFiles = globSync('src/data/**/*.yaml', { cwd: ROOT });
  let todoCount = 0;
  for (const f of yamlFiles) {
    const c = read(f);
    const m = c.match(/#\s*TODO[^\n]*/g);
    if (m) {
      warn(f + ' has ' + m.length + ' TODO(s)');
      todoCount += m.length;
    }
  }
  if (todoCount === 0) ok('No TODO placeholders in data YAML files');
}

// ── 4. Check config YAML files for TODO ──
function checkConfigTodos() {
  const configFiles = globSync('src/config.*.yaml', { cwd: ROOT });
  let todoCount = 0;
  for (const f of configFiles) {
    const c = read(f);
    const m = c.match(/#\s*TODO[^\n]*/g);
    if (m) {
      warn(f + ' has ' + m.length + ' TODO(s)');
      todoCount += m.length;
    }
  }
  if (todoCount === 0) ok('No TODO placeholders in config files');
}

// ── 5. Check for hardcoded English in [lang] pages ──
function checkHardcodedEnglish() {
  const astroFiles = globSync('src/pages/[lang]/**/*.astro', { cwd: ROOT });
  for (const f of astroFiles) {
    const c = read(f);
    if (c.includes('const t =') || c.includes('getPageContent') || c.includes('localizeProduct')) continue;
    if (c.includes('getStaticPaths') && c.includes('languages') && c.includes('<p') && !c.includes('t(')) {
      warn(f + ' may have hardcoded English text behind [lang] routes');
    }
  }
}

// ── Summary ──
function summary() {
  console.log('\n=== Summary ===');
  console.log('  Issues (FAIL): ' + issues.length);
  console.log('  Warnings:      ' + warns.length);
  if (issues.length === 0) console.log('  All translations checks passed.');
  else {
    console.log('  Failing checks:');
    for (const i of issues) console.log('    - ' + i);
  }

  if (process.argv.includes('--json')) {
    const result = {
      passed: issues.length === 0,
      issues: issues,
      warnings: warns,
      totalIssues: issues.length,
      totalWarnings: warns.length,
    };
    console.log(JSON.stringify(result, null, 2));
  }

  if (process.argv.includes('--fail') && issues.length > 0) process.exit(1);
}

// ── Main ──
console.log('=== Translation Self-Check ===\n');
const LOCALES = loadLocales();
const UI = checkLocaleCoverage(LOCALES);
checkNav(LOCALES, UI);
checkTodos();
checkConfigTodos();
checkHardcodedEnglish();
summary();
