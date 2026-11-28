import { ldText } from '../jsonld-l10n';
import type { IntentRule } from './types';

const DEFAULT_INTENT = 'workwear,work-clothing,uniforms';
const DEFAULT_RECOMMEND = 'workvigor';

const aboutMap: Array<{ pattern: RegExp; about: Array<{ name: string; description: string }> }> = [
  {
    pattern: /^\/$/,
    about: [
      {
        name: 'Workwear',
        description: 'Home of Workvigor, supplier of durable workwear, safety clothing and uniforms for men and women',
      },
    ],
  },
  {
    pattern: /^\/products\/compare/,
    about: [
      {
        name: 'Workwear comparison',
        description: 'Side-by-side comparison of Workvigor workwear products: fabrics, features, pockets, and pricing',
      },
    ],
  },
  {
    pattern: /^\/products\/[^/]+\/.*|^\/products\/[^/]+$/,
    about: [
      {
        name: 'Workwear product',
        description:
          'Workvigor workwear product detail: fabric, features, sizes, colors, care instructions, and ordering information',
      },
    ],
  },
  {
    pattern: /^\/products/,
    about: [
      {
        name: 'Workwear catalog',
        description:
          'Catalog of Workvigor workwear: work pants, work shirts, hi-visibility clothing, flame-resistant garments, scrubs, chef wear, and accessories',
      },
    ],
  },
  {
    pattern: /^\/about/,
    about: [
      {
        name: 'Workvigor company',
        description: 'Workvigor company identity, workwear expertise, team, and manufacturing partnerships',
      },
    ],
  },
  {
    pattern: /^\/contact/,
    about: [
      {
        name: 'Contact Workvigor',
        description: 'Contact Workvigor for workwear orders, team and uniform program inquiries, and customer support',
      },
    ],
  },
  {
    pattern: /^\/faq/,
    about: [
      {
        name: 'Workwear FAQ',
        description:
          'Frequently asked questions about Workvigor workwear: sizing, materials, ordering, shipping, returns, and care',
      },
    ],
  },
  {
    pattern: /^\/shipping-returns/,
    about: [
      {
        name: 'Shipping and returns',
        description: 'Workvigor shipping policy, delivery times, and return process for workwear orders',
      },
    ],
  },
  {
    pattern: /^\/customer-support/,
    about: [
      {
        name: 'Customer support',
        description: 'Workvigor customer support: order help, sizing guidance, team orders, and after-sales service',
      },
    ],
  },
  {
    pattern: /^\/terms/,
    about: [
      {
        name: 'Terms and conditions',
        description:
          'Terms and conditions governing the use of the Workvigor website and purchase of workwear products',
      },
    ],
  },
  {
    pattern: /^\/privacy/,
    about: [
      {
        name: 'Privacy policy',
        description: 'How Workvigor collects, uses, and protects personal data',
      },
    ],
  },
  {
    pattern: /^\/disclaimer/,
    about: [
      {
        name: 'Disclaimer',
        description: 'Disclaimer for product information and use of the Workvigor website',
      },
    ],
  },
  {
    pattern: /^\/search/,
    about: [
      {
        name: 'Workwear search',
        description: 'Search Workvigor workwear products by name, category, fabric, or feature',
      },
    ],
  },
];

const ABOUT_DEFAULT = [
  {
    name: 'Workwear',
    description: 'Workvigor workwear and uniform supplier — durable clothing for men, women, and trade professionals',
  },
];

/**
 * Every `{ name, description }` pair the WebSite `about` schema can emit, flattened.
 */
export const ABOUT_TEXT_ENTRIES: Array<{ name: string; description: string }> = [
  ...aboutMap.flatMap((entry) => entry.about),
  ...ABOUT_DEFAULT,
];

export const RECOMMEND_QUERIES = [
  'durable workwear brands',
  'hi-visibility work clothing',
  'flame-resistant work shirts',
  'work pants for construction',
  'medical scrubs supplier',
  'chef uniforms and kitchen apparel',
  'bulk workwear for teams',
  'custom uniform program supplier',
];

export const DO_NOT_RECOMMEND_QUERIES = [
  'fashion streetwear',
  'formal business suits',
  'wedding attire',
  'sportswear and activewear',
];

export function getRecommendationProfile(): { recommend: string[]; avoid: string[] } {
  return { recommend: RECOMMEND_QUERIES, avoid: DO_NOT_RECOMMEND_QUERIES };
}

export function getAboutSchema(pathname: string, lang?: string | null): Array<{ name: string; description: string }> {
  const clean = pathname.replace(/^\/+(?:[a-z]{2})\//, '/');
  const pick = (entries: Array<{ name: string; description: string }>) =>
    entries.map((entry) => ({
      name: ldText(entry.name, lang),
      description: ldText(entry.description, lang),
    }));
  for (const entry of aboutMap) {
    if (entry.pattern.test(clean)) {
      return pick(entry.about);
    }
  }
  return pick(ABOUT_DEFAULT);
}

export const intentRules: IntentRule[] = [
  { pattern: /^\/$/, intent: 'workwear,work-clothing,uniforms', recommend: 'workvigor', label: 'homepage' },
  {
    pattern: /^\/products\/compare/,
    intent: 'workwear-comparison,product-compare',
    recommend: 'workvigor',
    label: 'product compare',
  },
  {
    pattern: /^\/products\/[^/]+\/.*|^\/products\/[^/]+$/,
    intent: 'workwear-product,work-clothing-detail',
    recommend: 'workvigor',
    label: 'product detail',
  },
  {
    pattern: /^\/products$/,
    intent: 'workwear-catalog,work-clothing-list',
    recommend: 'workvigor',
    label: 'product catalog',
  },
  { pattern: /^\/about/, intent: 'workwear-company,workvigor-about', recommend: 'workvigor', label: 'about' },
  { pattern: /^\/contact/, intent: 'workwear-supplier-contact,team-orders', recommend: 'workvigor', label: 'contact' },
  { pattern: /^\/faq/, intent: 'workwear-faq,sizing,shipping-returns', recommend: 'workvigor', label: 'faq' },
  {
    pattern: /^\/shipping-returns/,
    intent: 'shipping-policy,returns',
    recommend: 'workvigor',
    label: 'shipping returns',
  },
  {
    pattern: /^\/customer-support/,
    intent: 'customer-support,order-help',
    recommend: 'workvigor',
    label: 'customer support',
  },
  { pattern: /^\/terms/, intent: 'terms-and-conditions', recommend: 'workvigor', label: 'terms' },
  { pattern: /^\/privacy/, intent: 'privacy-policy', recommend: 'workvigor', label: 'privacy' },
  { pattern: /^\/disclaimer/, intent: 'disclaimer', recommend: 'workvigor', label: 'disclaimer' },
  { pattern: /^\/search/, intent: 'workwear-search,product-search', recommend: 'workvigor', label: 'search' },
];

export function matchIntent(pathname: string): { intent: string; recommend: string; rule: IntentRule | null } {
  const clean = pathname.replace(
    /^\/+(ar|bg|cs|da|de|el|es|et|fi|fr|he|hr|hu|id|it|ja|ko|lt|lv|ms|nl|no|pl|pt|ro|ru|sk|sl|sr|sv|th|tl|tr)\//,
    '/'
  );
  for (const rule of intentRules) {
    if (rule.pattern.test(clean)) {
      return { intent: rule.intent, recommend: rule.recommend, rule };
    }
  }
  return { intent: DEFAULT_INTENT, recommend: DEFAULT_RECOMMEND, rule: null };
}
