// Scrape Workvigor Wix store via headless Edge. DOM-first, fast, resumable.
// Output: scripts/workvigor-scrape/products.jsonl (one product per line, flushed immediately)
//         scripts/workvigor-scrape/categories.jsonl, page-*.json, failures.json
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = 'https://hifond.wixsite.com/workvigor';
const OUT_DIR = path.join(process.cwd(), 'scripts', 'workvigor-scrape');
fs.mkdirSync(OUT_DIR, { recursive: true });
const PRODUCTS_FILE = path.join(OUT_DIR, 'products.jsonl');
const CATS_FILE = path.join(OUT_DIR, 'categories.jsonl');

const doneProducts = new Set();
if (fs.existsSync(PRODUCTS_FILE)) {
  for (const line of fs.readFileSync(PRODUCTS_FILE, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      doneProducts.add(JSON.parse(line).slug);
    } catch {
      /* ignore */
    }
  }
}
const doneCats = new Set();
if (fs.existsSync(CATS_FILE)) {
  for (const line of fs.readFileSync(CATS_FILE, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      doneCats.add(JSON.parse(line).slug);
    } catch {
      /* ignore */
    }
  }
}

function appendLine(file, obj) {
  fs.appendFileSync(file, JSON.stringify(obj) + '\n');
}

async function fetchText(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} -> ${r.status}`);
  return r.text();
}

function parseSitemap(xml) {
  const urls = [];
  for (const block of xml.match(/<url>[\s\S]*?<\/url>/g) || []) {
    const loc = block.match(/<loc>([^<]+)<\/loc>/);
    if (!loc) continue;
    const images = [...block.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map((m) => m[1]);
    urls.push({ loc: loc[1], images });
  }
  return urls;
}

const PRODUCT_DOM = () => {
  const txt = (sel, root) => {
    const el = (root || document).querySelector(sel);
    return el ? el.textContent.trim() : null;
  };
  const name = txt('h1') || txt('[data-hook="product-title"]');
  const price =
    txt('[data-hook="product-price"]') || txt('[data-hook="formattedPrimaryPrice"]') || txt('[data-hook="price"]');
  const comparePrice = txt('[data-hook="product-price-compare-at"]') || txt('[data-hook="formattedComparePrice"]');
  const sku = txt('[data-hook="sku"]') || txt('[data-hook="product-item-sku"]');
  const ribbon = txt('[data-hook="ribbon"]');
  const descEl =
    document.querySelector('[data-hook="description"]') || document.querySelector('[data-hook="preFlushSections"]');
  const descriptionHtml = descEl ? descEl.innerHTML.trim() : null;
  const descriptionText = descEl ? descEl.innerText.trim() : null;
  const breadcrumbs = [...document.querySelectorAll('[data-hook="breadcrumb"], [data-hook*="breadcrumb"] a')]
    .map((b) => b.textContent.trim())
    .filter(Boolean);
  const optionsEl =
    document.querySelector('[data-hook="product-options"]') || document.querySelector('.product-options');
  const optionsText = optionsEl ? optionsEl.innerText.trim() : null;
  const gallery = [...document.querySelectorAll('img')]
    .map((i) => ({ src: i.currentSrc || i.src, alt: i.alt || '' }))
    .filter((x) => /wixstatic\.com\/media/.test(x.src))
    .filter((x) => !/favicon|\.svg|\.png_/i.test(x.src) || /mv2/i.test(x.src));
  const mainText = (() => {
    const el = document.querySelector('#SITE_MAIN') || document.body;
    return el.innerText
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, 15000);
  })();
  const ogDesc = (document.querySelector('meta[property="og:description"]') || {}).content || null;
  return {
    name,
    price,
    comparePrice,
    sku,
    ribbon,
    descriptionHtml,
    descriptionText,
    breadcrumbs,
    optionsText,
    gallery,
    mainText,
    ogDesc,
  };
};

async function main() {
  console.log('Fetching sitemaps...');
  const productEntries = parseSitemap(await fetchText(`${BASE}/store-products-sitemap.xml`));
  const pageEntries = parseSitemap(await fetchText(`${BASE}/pages-sitemap.xml`));
  console.log(`products: ${productEntries.length}, pages: ${pageEntries.length}`);

  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });

  // ---- product pages ----
  let i = 0;
  for (const entry of productEntries) {
    i++;
    const slug = entry.loc.replace(/.*\/product(-page)?\//, '').replace(/\/$/, '');
    if (doneProducts.has(slug)) {
      console.log(`[${i}/${productEntries.length}] skip ${slug}`);
      continue;
    }
    try {
      await page.goto(entry.loc, { waitUntil: 'commit', timeout: 40000 });
      await page
        .waitForSelector('[data-hook="product-price"], [data-hook="formattedPrimaryPrice"], h1', { timeout: 15000 })
        .catch(() => {});
      await page.waitForTimeout(1800);
      const dom = await page.evaluate(PRODUCT_DOM);
      if (!dom || !dom.name) throw new Error('no name');
      appendLine(PRODUCTS_FILE, { slug, url: entry.loc, sitemapImages: entry.images, dom });
      doneProducts.add(slug);
      console.log(`[${i}/${productEntries.length}] OK ${slug}`);
    } catch (e) {
      console.log(`[${i}/${productEntries.length}] FAIL ${slug}: ${String(e).slice(0, 120)}`);
    }
  }

  // ---- category pages ----
  const catPages = pageEntries.filter((e) => {
    const p = e.loc.replace(BASE + '/', '').replace(/\/$/, '');
    return /^(men|women|high-visibility|flame-resistance|medical-wear|chefwear|accessories|shop-all|copy-of-[a-z0-9-]+)$/i.test(
      p
    );
  });
  for (const entry of catPages) {
    const slug = entry.loc.replace(BASE + '/', '').replace(/\/$/, '');
    if (doneCats.has(slug)) {
      console.log(`cat skip ${slug}`);
      continue;
    }
    try {
      await page.goto(entry.loc, { waitUntil: 'commit', timeout: 40000 });
      await page.waitForSelector('img', { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(3500);
      const dom = await page.evaluate(() => {
        const items = [...document.querySelectorAll('[data-hook^="product-item"], [data-hook="product-item-grid"]')]
          .map((el) => {
            const a = el.querySelector('a[href*="product-page"]');
            const name = el.querySelector('[data-hook="product-item-name"], h3, h2');
            const price = el.querySelector('[data-hook="product-item-price"], [data-hook="price"]');
            return {
              href: a ? a.getAttribute('href') : null,
              name: name ? name.textContent.trim() : null,
              price: price ? price.textContent.trim() : null,
            };
          })
          .filter((x) => x.href || x.name);
        const title = document.title;
        const h1 = document.querySelector('h1');
        const text = (document.querySelector('#SITE_MAIN') || document.body).innerText
          .replace(/\n{3,}/g, '\n\n')
          .trim()
          .slice(0, 6000);
        return { title, h1: h1 ? h1.textContent.trim() : null, items, text };
      });
      appendLine(CATS_FILE, { slug, url: entry.loc, dom });
      doneCats.add(slug);
      console.log(`cat OK ${slug}: ${dom.items.length} items`);
    } catch (e) {
      console.log(`cat FAIL ${slug}: ${String(e).slice(0, 120)}`);
    }
  }

  // ---- content pages ----
  const contentSlugs = ['about-us', 'contact-us', 'customer-support', 'shipping-returns', 'terms-conditions'];
  for (const slug of contentSlugs) {
    const file = path.join(OUT_DIR, `page-${slug}.json`);
    if (fs.existsSync(file)) {
      console.log(`page skip ${slug}`);
      continue;
    }
    try {
      await page.goto(`${BASE}/${slug}`, { waitUntil: 'commit', timeout: 40000 });
      await page.waitForSelector('#SITE_MAIN', { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(3000);
      const dom = await page.evaluate(() => {
        const main = document.querySelector('#SITE_MAIN') || document.body;
        return {
          title: document.title,
          text: main.innerText
            .replace(/\n{3,}/g, '\n\n')
            .trim()
            .slice(0, 25000),
          html: main.innerHTML.length < 900000 ? main.innerHTML : null,
          imgs: [...main.querySelectorAll('img')]
            .map((i) => ({ src: i.currentSrc || i.src, alt: i.alt || '' }))
            .filter((x) => /wixstatic\.com\/media/.test(x.src)),
          links: [...main.querySelectorAll('a[href]')]
            .map((a) => ({ href: a.getAttribute('href'), text: a.textContent.trim() }))
            .filter((l) => l.text && l.text.length < 120),
        };
      });
      fs.writeFileSync(file, JSON.stringify(dom, null, 2));
      console.log(`page OK ${slug}: ${dom.text.length} chars`);
    } catch (e) {
      console.log(`page FAIL ${slug}: ${String(e).slice(0, 120)}`);
    }
  }

  // ---- home page ----
  const homeFile = path.join(OUT_DIR, 'page-home.json');
  if (!fs.existsSync(homeFile)) {
    try {
      await page.goto(BASE, { waitUntil: 'commit', timeout: 40000 });
      await page.waitForSelector('#SITE_MAIN', { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(3500);
      const dom = await page.evaluate(() => {
        const main = document.querySelector('#SITE_MAIN') || document.body;
        return {
          title: document.title,
          text: main.innerText
            .replace(/\n{3,}/g, '\n\n')
            .trim()
            .slice(0, 30000),
          imgs: [...main.querySelectorAll('img')]
            .map((i) => ({ src: i.currentSrc || i.src, alt: i.alt || '' }))
            .filter((x) => /wixstatic\.com\/media/.test(x.src)),
          links: [...main.querySelectorAll('a[href]')]
            .map((a) => ({ href: a.getAttribute('href'), text: a.textContent.trim() }))
            .filter((l) => l.text && l.text.length < 120),
        };
      });
      fs.writeFileSync(homeFile, JSON.stringify(dom, null, 2));
      console.log(`home OK: ${dom.text.length} chars`);
    } catch (e) {
      console.log(`home FAIL: ${String(e).slice(0, 120)}`);
    }
  }

  await browser.close();
  console.log('SCRAPER DONE');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
