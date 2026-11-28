import { defaultLang } from './config';

/**
 * Locales the `aquafarer-news` worker actually serves. It registers one route
 * per language (workers/news-worker/wrangler.toml) and only knows the UI
 * strings of these locales (LANGS in workers/shared/news-render.ts), so any
 * other locale would emit `/xx/news` for a path that no route answers and the
 * Pages origin returns 404. Those languages keep the English `/news`.
 */
const NEWS_LOCALES = new Set(['fr', 'de', 'es', 'pt', 'ar', 'it', 'ru', 'pl', 'nl', 'sv', 'no', 'el', 'fi', 'da']);

/** Paths that are endpoints, not pages: never add a trailing slash to them. */
const NON_PAGE_PATH = /^\/(?:api|cdn-cgi|_astro|_image|keystatic\/api)(?:\/|$)/;
/** A last segment that looks like a file (`/rss.xml`, `/sitemap-index.xml`). */
const FILE_EXTENSION = /\.[a-z0-9]{2,5}$/i;

export const LOCALIZED_ROUTES = new Set([
  '/disclaimer',
  '/privacy',
  '/terms',
  '/products',
  '/rib-boats',
  '/inflatable-boats',
  '/supboard',
  '/accessory',
  '/guides',
  '/faq',
  '/v2',
  '/use-cases',
  '/compare',
  '/compare/sup-vs-kayak',
  '/compare/inflatable-vs-hardboard',
  '/llms/brand/aquafarer',
  '/llms/compare/sup-types',
  '/llms/industry/inflatable-water-sports',
  '/geo-report',
  '/learn',
  '/technology',
  '/safety',
  '/size-guide',
  '/journal',
  '/knowledge-graph',
  '/news',
  '/about',
  '/aquafarer-story',
  '/buyer-center',
  '/brand-marine-expertise',
  '/brand-global-presence',
  '/brand-why-aquafarer',
  '/why-aquafarer',
  '/brand/team',
  '/cases',
  '/certifications',
  '/ce-compliance',
  '/partners',
  '/request-quotation',
  '/resources',
  '/solutions-diving-center-boats',
  '/solutions-fishing-boat-solutions',
  '/solutions-marine-tourism-equipment',
  '/solutions-rescue-watercraft',
  '/solutions-yacht-tender-solutions',
  '/randdcenter',
  '/contact',
  '/factory',
  '/academy',
  '/custom',
  '/media',
  '/quality',
  '/quality-control',
  '/warranty',
  '/use-cases/search-and-rescue',
  '/engineering-perfection',
  '/engineering-capability',
  '/manufacturer',
  '/use-cases/disaster-relief',
  '/use-cases/commercial-workboats',
  '/solutions',
  '/solutions/by-industry',
  '/solutions/by-use-case',
  '/community',
  '/trust',
  '/design-powerhouse',
  '/engineering-team',
  '/knowledge',
  '/oem-odm-manufacturer',
  '/lifestyle',
  '/gallery',
  '/learn/sup',
  '/learn/inflatable-boat',
  '/learn/water-safety',
  '/learn/materials',
  '/compare/aluminum-vs-fiberglass',
  '/compare/commercial-vs-recreational-rib',
  '/compare/aquafarer-vs-traditional-manufacturers',
  '/factory/capacity',
  '/factory/quality-lab',
  '/factory/oem-capability',
  '/factory/tour',
  '/oem-odm-blueprint',
  '/oem-odm',
  '/solutions-matrix',
  '/research/engineering-whitepaper',
  '/solutions/clubs',
  '/solutions/resorts',
  '/solutions/entrepreneurs',
  '/solutions/rental-business',
  '/business-packages',
  '/success-stories',
  '/testimonials',
  '/why-aquafarer',
  '/industries/schools',
  '/industries/distributors',
  '/technical-drawings',
  '/oem-odm-rib-boats',
  '/factory-audit',
  '/dealers-distributors',
]);

/**
 * A canonical internal page URL. Cloudflare Pages serves every page from
 * `<path>/index.html`, so a link without the trailing slash always costs a 308
 * hop (that was ~42k extra requests/day from crawlers alone). Everything that
 * renders an internal href should produce this form.
 */
export function canonicalHref(href: string): string {
  if (!href || !href.startsWith('/') || href.startsWith('//')) return href;
  const { path, suffix } = splitHref(href);
  if (path === '/' || NON_PAGE_PATH.test(path)) return href;
  if (path.endsWith('/') || FILE_EXTENSION.test(path)) return href;
  return `${path}/${suffix}`;
}

/** Split `/a/b?x=1#y` into its path and the `?query#hash` suffix. */
function splitHref(href: string): { path: string; suffix: string } {
  const hashAt = href.indexOf('#');
  const hash = hashAt === -1 ? '' : href.slice(hashAt);
  const head = hashAt === -1 ? href : href.slice(0, hashAt);
  const queryAt = head.indexOf('?');
  return {
    path: queryAt === -1 ? head : head.slice(0, queryAt),
    suffix: (queryAt === -1 ? '' : head.slice(queryAt)) + hash,
  };
}

/** Does `path` (with or without its trailing slash) sit under a localized route? */
function isLocalizedRoute(path: string): boolean {
  const segments = path.split('/'); // ['', 'compare', 'sup-vs-kayak']
  for (let i = segments.length; i > 1; i--) {
    if (LOCALIZED_ROUTES.has(segments.slice(0, i).join('/'))) return true;
  }
  return false;
}

/** `/news`, `/news/`, `/news/page/2`, `/news/<slug>` — the news worker's tree. */
function isNewsPath(path: string): boolean {
  const clean = path.endsWith('/') ? path.slice(0, -1) : path;
  return clean === '/news' || clean.startsWith('/news/');
}

export function localizeHref(href: string | URL | undefined | null, locale: string): string {
  const str = typeof href === 'string' ? href : href?.toString() || '';
  if (!str || !str.startsWith('/') || str.startsWith('//')) return str || '';

  const { path, suffix } = splitHref(str);
  if (path === '/') return str;

  // The default language (en) is served at the root (see localizePath in
  // ./utils). The /en/ tree only carries mirrored redirect pages and worker
  // routes (e.g. /news, served by news-worker) have no /en/ twin at all, so
  // English links must stay un-prefixed or they 404 (/en/news).
  const localizable = locale !== defaultLang && (isNewsPath(path) ? NEWS_LOCALES.has(locale) : isLocalizedRoute(path));
  const localized = localizable ? `/${locale}${path}` : path;

  return canonicalHref(localized + suffix);
}

export function entityForHref(href?: string): string {
  if (!href) return 'page';
  const path = href.replace(/^\/+/g, '');
  if (path === '' || path === 'home') return 'brand';
  if (path.startsWith('products/compare') || path.startsWith('products/bundles') || path.startsWith('size-guide'))
    return 'product';
  if (path.startsWith('products') && !path.includes('/compare') && !path.includes('/bundles')) return 'product';
  if (path.startsWith('technology') || path.startsWith('randdcenter')) return 'technology';
  if (path.startsWith('safety')) return 'safety';
  if (path.startsWith('guides')) return 'guide';
  if (path.startsWith('news') || path.startsWith('blog')) return 'article';
  if (path.startsWith('about')) return 'brand';
  if (path.startsWith('services') || path.startsWith('pricing') || path.startsWith('contact')) return 'service';
  return 'page';
}
