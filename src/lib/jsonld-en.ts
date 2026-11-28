/**
 * English source text for the JSON-LD blocks that are emitted from code rather than
 * from page YAML (global entity `@graph`, `WebSite.about`, collection nodes).
 */
import facts from '../config/facts.json';

export const ENTITY_TEXT = {
  alternateName: facts.brand.alternateName,
  slogan: facts.brand.slogan,
  description: facts.brand.description,
  foundingLocation: 'Montclair, California, USA',
  streetAddress: facts.factory.streetAddress,
  addressLocality: facts.factory.city,
  addressRegion: facts.factory.province,
  founderJobTitle: facts.founder.jobTitle,
  founderDescription:
    'Workvigor team — workwear specialists with more than 20 years of industry experience serving brands, distributors, and workforce programs.',
  websiteDescription:
    'Workvigor — professional workwear and uniforms: high-visibility clothing, flame-resistant workwear, medical wear, and chef wear.',
  countriesServedLabel: 'Countries served',
  industry: ['Workwear Manufacturing', 'Uniform Programs'],
  regions: facts.reach.regions,
  knowsAbout: [
    'High-visibility workwear',
    'Flame-resistant workwear',
    'Work pants and work shirts',
    'Medical scrubs and nursing uniforms',
    'Chef wear and kitchen apparel',
    "Men's and women's work apparel",
    'Team and uniform program orders',
    'Workwear fabrics and garment care',
  ],
  founderKnowsAbout: ['Workwear Design', 'Uniform Programs', 'Safety Garments', 'Textile Sourcing'],
} as const;

/**
 * Page-level JSON-LD prose rendered from code.
 */
export const PAGE_TEXT = {
  authorName: 'Workvigor Team',
} as const;
