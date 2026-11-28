import fs from 'node:fs';
const dir = 'scripts/workvigor-scrape';
const cats = fs
  .readFileSync(`${dir}/categories.jsonl`, 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l));
for (const c of cats) {
  const names = [...new Set((c.dom.items || []).map((i) => i.name).filter(Boolean))];
  console.log(`\n===== ${c.slug} (${names.length}) =====`);
  for (const n of names) console.log('  ', n);
}
