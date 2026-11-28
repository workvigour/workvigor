/**
 * English source text for the JSON-LD blocks that are emitted from code rather than
 * from page YAML (global entity `@graph`, `WebSite.about`, collection nodes).
 *
 * These strings are the single source for both the renderers (`schema-graph.ts`,
 * `Layout.astro`, `geo-seo/intent.ts`, the localized pages) and
 * `scripts/translate-jsonld-l10n.ts`, which fills `jsonld-l10n-mt.ts`. Keeping them
 * here means the translator can never drift from what actually ships.
 */
import facts from '../config/facts.json';
import { ABOUT_TEXT_ENTRIES } from './geo-seo/intent';

export const ENTITY_TEXT = {
  alternateName: facts.brand.alternateName,
  slogan: facts.brand.slogan,
  description: facts.brand.description,
  foundingLocation: 'Economic Development Zone, Laixi, Qingdao',
  streetAddress: facts.factory.streetAddress,
  addressLocality: facts.factory.city,
  addressRegion: facts.factory.province,
  founderJobTitle: facts.founder.jobTitle,
  founderDescription:
    'Marine manufacturing expert who founded Aquafarer in 2012. Decades of experience in inflatable watercraft engineering, OEM/ODM production, and global marine industry standards.',
  websiteDescription: 'RIB boats, inflatable boats and SUP boards manufacturer with full OEM/ODM capability.',
  countriesServedLabel: 'Countries served',
  industry: ['Marine Manufacturing', 'Inflatable Watercraft OEM/ODM'],
  regions: facts.reach.regions,
  knowsAbout: [
    'Inflatable SUP board manufacturing',
    'Drop-stitch core lamination technology',
    'OEM/ODM water sports equipment production',
    'PVC inflatable boat manufacturing',
    'Hypalon RIB boat fabrication',
    'Private label water sports branding',
    'Custom mold design and 3D prototyping',
    'Marine quality testing and pressure validation',
    'BSCI social compliance auditing',
    'ISO 9001:2015 certified manufacturing',
    'CE EN ISO 6185 inflatable boat compliance',
    'FOB Qingdao bulk logistics',
  ],
  founderKnowsAbout: [
    'Inflatable Boat Manufacturing',
    'Marine Engineering',
    'PVC/Hypalon Fabrication',
    'Water Sports Equipment Design',
    'OEM/ODM Production',
  ],
} as const;

/**
 * Page-level JSON-LD prose (Service / Article / CollectionPage nodes and the FAQ
 * answers that pages hard-code instead of pulling from YAML).
 */
export const PAGE_TEXT = {
  worldwide: 'Worldwide',
  global: 'Global',
  authorName: 'Aquafarer Team',
  solutions: {
    name: 'Water Sports Business Solutions — Clubs, Resorts & Industry',
    description:
      'Equipment packages and custom watercraft for water sports clubs, resorts, hospitality brands, entrepreneurs, diving centers, rescue services, fishing, and marine tourism.',
    serviceType: 'Business Solutions',
    items: [
      {
        name: 'Water Sports Clubs',
        description: 'Equipment packages and branding for SUP clubs, kayak clubs, surf schools',
      },
      {
        name: 'Resorts & Hotels',
        description: 'Premium water sports programs for hospitality properties',
      },
      {
        name: 'Water Brand Entrepreneurs',
        description: 'Private label OEM/ODM for new water sports brands',
      },
      { name: 'Diving Center Boats', description: 'RIB boats and support craft for dive operations' },
      { name: 'Rescue Watercraft', description: 'Search and rescue inflatable boats' },
      { name: 'Marine Tourism', description: 'Tour boats and guest transport vessels' },
      { name: 'Fishing Boats', description: 'Small craft for commercial and sport fishing' },
      { name: 'Yacht Tenders', description: 'Custom tender boats for superyachts' },
    ],
  },
  qualityControlFaq: {
    aql: 'Acceptable Quality Level per ISO 2859 — statistically valid sampling method ensuring 99.3% defect-free rate.',
  },
  whyAquafarerFaq: {
    factory:
      'Direct factory (no trading company), 64 CE-certified models, ISO 9001 (SGS), 99.3% defect-free rate, and flexible MOQs from 2-10 units.',
  },
  hinWinFaq: {
    mark: 'The primary HIN/WIN must be on the starboard side of the transom, upper area, readable without disassembly. A second hidden mark must be placed internally for anti-theft and traceability. Both must be permanent and match the DoC.',
  },
  contentLibrary: {
    name: 'Aquafarer Content Library',
    description: 'Guides, comparisons, and brand stories',
  },
  guides: {
    name: 'Aquafarer Guides',
    description: 'Water sports guides and tutorials',
  },
  academy: {
    name: 'Aquafarer Academy — Learning Center',
    description: 'Guides and tutorials for every skill level from SUP basics to advanced rescue techniques.',
  },
  technology: {
    headline: 'Technology & Materials — Drop-Stitch Core, PVC, Hypalon',
    description:
      'Aquafarer product technology: drop-stitch core construction at 12-15 PSI, marine-grade PVC fusion-welded fabric, Hypalon CSM rubber tubes, air deck floor systems. In-house materials R&D since 2012.',
  },
  testimonials: {
    label: 'Testimonials',
    serviceType: 'Testimonials',
  },
  serviceTypes: {
    brandAuthority: 'Brand Authority',
    productEngineering: 'Product Engineering',
    distributorProgram: 'Distributor Program',
    clubSolutions: 'Club Solutions',
    resortSolutions: 'Resort Solutions',
  },
  certifications: {
    items: ['CE Certification', 'UKCA Marking', 'BSCI Compliance', 'REACH Compliance'],
  },
  story: {
    regions: ['Europe', 'Asia-Pacific', 'Americas', 'Middle East', 'Africa'],
  },
  breadcrumbs: {
    knowledge: 'Knowledge',
    marineIndustry: 'Marine Industry',
    inflatableBoatGuide: 'Inflatable Boat Guide',
    aquaculture: 'Aquaculture',
    watersports: 'Watersports',
  },
  evidence: {
    productTestResults: 'Aquafarer Product Test Results',
  },
  faq: {
    rfWelding: 'What is RF welding?',
    pvcHypalonLifespan: 'Which lasts longer?',
  },
} as const;

/** Every English string that needs a machine translation for the JSON-LD output. */
export function jsonLdEnTexts(): string[] {
  const out = new Set<string>([
    ENTITY_TEXT.alternateName,
    ENTITY_TEXT.slogan,
    ENTITY_TEXT.description,
    ENTITY_TEXT.foundingLocation,
    ENTITY_TEXT.streetAddress,
    ENTITY_TEXT.addressLocality,
    ENTITY_TEXT.addressRegion,
    ENTITY_TEXT.founderJobTitle,
    ENTITY_TEXT.founderDescription,
    ENTITY_TEXT.websiteDescription,
    ENTITY_TEXT.countriesServedLabel,
    ...ENTITY_TEXT.industry,
    ...ENTITY_TEXT.regions,
    ...ENTITY_TEXT.knowsAbout,
    ...ENTITY_TEXT.founderKnowsAbout,
    PAGE_TEXT.worldwide,
    PAGE_TEXT.global,
    PAGE_TEXT.authorName,
    PAGE_TEXT.solutions.name,
    PAGE_TEXT.solutions.description,
    PAGE_TEXT.solutions.serviceType,
    PAGE_TEXT.qualityControlFaq.aql,
    PAGE_TEXT.whyAquafarerFaq.factory,
    PAGE_TEXT.hinWinFaq.mark,
    PAGE_TEXT.contentLibrary.name,
    PAGE_TEXT.contentLibrary.description,
    PAGE_TEXT.guides.name,
    PAGE_TEXT.guides.description,
    PAGE_TEXT.academy.name,
    PAGE_TEXT.academy.description,
    PAGE_TEXT.technology.headline,
    PAGE_TEXT.technology.description,
    PAGE_TEXT.testimonials.label,
    PAGE_TEXT.testimonials.serviceType,
    ...Object.values(PAGE_TEXT.serviceTypes),
    ...PAGE_TEXT.certifications.items,
    ...PAGE_TEXT.story.regions,
    ...Object.values(PAGE_TEXT.breadcrumbs),
    ...Object.values(PAGE_TEXT.evidence),
    ...Object.values(PAGE_TEXT.faq),
    ...PAGE_TEXT.solutions.items.flatMap((item) => [item.name, item.description]),
  ]);
  for (const entry of ABOUT_TEXT_ENTRIES) {
    if (entry.name) out.add(entry.name);
    if (entry.description) out.add(entry.description);
  }
  return [...out];
}
