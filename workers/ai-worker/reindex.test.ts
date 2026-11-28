// Offline regression harness for workers/ai-worker: exercises /api/reindex against
// mocked Workers AI, Vectorize, R2 and the published corpus, so the free-plan index
// scope (en+de+es), locale retirement, quota pause and keyword degradation can be
// verified without touching production.
//
//   npx tsx workers/ai-worker/reindex.test.ts
import assert from 'node:assert/strict';

const worker = (await import('./index.ts')).default;

// --- fixtures ---------------------------------------------------------------
const LOCALES = ['en', 'de', 'es', 'fr', 'it', 'ja'];
const CHUNKS = { en: 5, de: 4, es: 3, fr: 6, it: 2, ja: 2 };
const manifest = {
  version: 1,
  generatedAt: '2026-11-10T00:00:00.000Z',
  model: '@cf/baai/bge-m3',
  dimensions: 1024,
  locales: LOCALES.map((locale) => ({
    locale,
    file: `/ai-corpus/${locale}.json`,
    chunks: CHUNKS[locale],
    hash: `h-${locale}-1`,
  })),
};
const corpus = Object.fromEntries(
  LOCALES.map((locale) => [
    locale,
    {
      locale,
      model: '@cf/baai/bge-m3',
      dimensions: 1024,
      chunks: Array.from({ length: CHUNKS[locale] }, (_, i) => ({
        id: `id-${locale}-${i}`,
        locale,
        url: `/${locale}/page-${i}/`,
        title: `t-${locale}-${i}`,
        text: `text ${locale} ${i}`,
        type: 'page',
      })),
    },
  ])
);

const r2 = new Map();
const upserted = new Set();
const deleted = [];
let aiCalls = 0;
let aiQuotaError = false;

globalThis.fetch = async (url) => {
  const u = String(url);
  if (u.endsWith('/ai-corpus.json')) return new Response(JSON.stringify(manifest));
  const m = /\/ai-corpus\/([a-z]{2})\.json$/.exec(u);
  if (m) return new Response(JSON.stringify(corpus[m[1]]));
  throw new Error(`unexpected fetch ${u}`);
};

const env = {
  SITE_ORIGIN: 'https://example.test',
  REINDEX_TOKEN: 'tok',
  INDEX_LOCALES: 'en,de,es',
  AI: {
    async run(...args) {
      aiCalls++;
      if (aiQuotaError) {
        throw new Error(
          '4006: you have used up your daily free allocation of 10,000 neurons, please upgrade to Cloudflare Workers Paid plan'
        );
      }
      const texts = args[1]?.text ?? [];
      return { data: texts.map(() => new Array(1024).fill(0.01)) };
    },
  },
  VECTORIZE: {
    async upsert(vectors) {
      for (const v of vectors) upserted.add(v.id);
      return { mutationId: 'm' };
    },
    async deleteByIds(ids) {
      for (const id of ids) {
        upserted.delete(id);
        deleted.push(id);
      }
      return { mutationId: 'm' };
    },
    async query() {
      return { matches: [] };
    },
  },
  DATA_BUCKET: {
    async get(key) {
      if (!r2.has(key)) return null;
      return { text: async () => r2.get(key) };
    },
    async put(key, value) {
      r2.set(key, typeof value === 'string' ? value : JSON.stringify(value));
    },
    async delete(key) {
      r2.delete(key);
    },
    async list() {
      return { objects: [], truncated: false };
    },
  },
};
const ctx = { waitUntil() {}, passThroughOnException() {} };

async function reindex(body = {}) {
  const res = await worker.fetch(
    new Request('https://example.test/api/reindex', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    env,
    ctx
  );
  return { status: res.status, json: await res.json() };
}

// Pre-seed meta as if the old 34-locale build had populated fr/it/ja + an up-to-date de.
r2.set(
  'ai/corpus-meta.json',
  JSON.stringify({
    en: { hash: 'h-en-0', count: 5, ids: ['id-en-0', 'id-en-1', 'id-en-2', 'id-en-3', 'id-en-4'] },
    de: { hash: 'h-de-1', count: 2, ids: ['id-de-0', 'id-de-1'] },
    fr: { hash: 'h-fr-1', count: 6, ids: ['id-fr-0', 'id-fr-1', 'id-fr-2', 'id-fr-3', 'id-fr-4', 'id-fr-5'] },
    it: { hash: 'h-it-1', count: 2, ids: ['id-it-0', 'id-it-1'] },
    ja: { hash: 'h-ja-1', count: 2, ids: ['id-ja-0', 'id-ja-1'] },
  })
);
for (const id of ['id-en-0', 'id-de-0', 'id-fr-0', 'id-it-0', 'id-ja-0']) upserted.add(id);

// 1) First call must retire fr/it/ja before building anything.
let r = await reindex();
assert.equal(r.status, 200, 'retire call should be 200');
assert.equal(r.json.status, 'retiring');
assert.deepEqual(
  deleted.sort(),
  ['id-fr-0', 'id-fr-1', 'id-fr-2', 'id-fr-3', 'id-fr-4', 'id-fr-5', 'id-it-0', 'id-it-1', 'id-ja-0', 'id-ja-1'].sort()
);
assert.equal(aiCalls, 0, 'no embeddings while retiring');
console.log('✓ retired non-indexed locales first, without spending neurons');

// 2) Next call builds en (hash changed) + es (never built); de is up to date.
r = await reindex();
assert.equal(r.status, 200);
assert.ok(['running', 'done'].includes(r.json.status), `unexpected status ${r.json.status}`);
const builtLocales = Object.keys(r.json.processed).sort();
assert.deepEqual(builtLocales, ['en', 'es'], `should only embed indexed+stale locales, got ${builtLocales}`);
assert.equal(aiCalls, 2, 'one embedding call per rebuilt locale');
const meta = JSON.parse(r2.get('ai/corpus-meta.json'));
assert.deepEqual(Object.keys(meta).sort(), ['de', 'en', 'es'], 'fr/it/ja must be gone from meta');
assert.ok(!upserted.has('id-fr-0') && upserted.has('id-es-0'), 'vector set follows the new scope');
console.log('✓ rebuilt only en+es, dropped fr/it/ja from meta and the index');

// 3) Steady state: nothing changed -> up-to-date, zero embeddings.
r = await reindex();
assert.equal(r.json.done, true);
assert.equal(r.json.status, 'up-to-date');
assert.equal(aiCalls, 2, 'no new embedding calls when hashes match');
console.log('✓ steady state costs nothing');

// 4) Quota exhaustion mid-build -> 503 paused with reason, progress persisted.
r2.delete('ai/reindex-state.json');
meta.es = { hash: 'h-es-0', count: 0, ids: [] };
r2.set('ai/corpus-meta.json', JSON.stringify(meta));
aiQuotaError = true;
r = await reindex({ force: true });
assert.equal(r.status, 503, 'quota exhaustion must be 503, not 500');
assert.equal(r.json.paused, 'budget');
assert.equal(r.json.reason, 'workers-ai-neurons');
const state = JSON.parse(r2.get('ai/reindex-state.json'));
assert.equal(state.status, 'running', 'queue must stay resumable');
console.log('✓ quota exhaustion pauses (503 + reason) and keeps the queue');

// 5) A body-level quota error on /api/ask degrades to keyword answers.
aiQuotaError = true;
const askRes = await worker.fetch(
  new Request('https://example.test/api/ask', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ question: 'workwear', locale: 'en' }),
  }),
  env,
  ctx
);
const ask = await askRes.json();
assert.equal(askRes.status, 200, 'ask must not 500 on quota');
assert.ok(['keyword', 'none'].includes(ask.mode), `expected keyword mode, got ${ask.mode}`);
console.log('✓ /api/ask degrades to keyword instead of 500');

// 6) Non-indexed locale never touches the vector index.
aiQuotaError = false;
const frRes = await worker.fetch(
  new Request('https://example.test/api/ask', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ question: 'bateau', locale: 'fr' }),
  }),
  env,
  ctx
);
const fr = await frRes.json();
assert.ok(['keyword', 'none'].includes(fr.mode), `fr must use keyword, got ${fr.mode}`);
console.log('✓ non-indexed locale answers from keyword search');

console.log('\nall reindex checks passed');
