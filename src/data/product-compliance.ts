export interface ProductCompliance {
  certs: { label: string; standard?: string; body?: string }[];
  materialCompliance: string[];
  testStandards: string[];
  warranty: string;
}

const BASE_COMPLIANCE: ProductCompliance = {
  certs: [],
  materialCompliance: [],
  testStandards: [],
  warranty: 'Manufacturer warranty against defects in materials and workmanship',
};

const complianceByCategory: Record<string, ProductCompliance> = {
  men: { ...BASE_COMPLIANCE },
  women: { ...BASE_COMPLIANCE },
  'high-visibility': {
    ...BASE_COMPLIANCE,
    testStandards: ['Conspicuity materials selected for daytime and low-light visibility'],
  },
  'flame-resistance': {
    ...BASE_COMPLIANCE,
    testStandards: ['Built with flame resistant (FR) fabrics for thermal-hazard environments'],
  },
  'medical-wear': {
    ...BASE_COMPLIANCE,
    testStandards: ['Fabrics selected for frequent commercial laundering and hygiene requirements'],
  },
  chefwear: {
    ...BASE_COMPLIANCE,
    testStandards: ['Easy-care, stain-resistant fabrics selected for commercial kitchen use'],
  },
  accessories: { ...BASE_COMPLIANCE },
};

const defaultCompliance: ProductCompliance = { ...BASE_COMPLIANCE };

export function getProductCompliance(category?: string): ProductCompliance {
  if (!category) return defaultCompliance;
  const key = category.toLowerCase();
  return complianceByCategory[key] || defaultCompliance;
}
