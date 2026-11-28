import { products, type ProductRecord } from '~/data/products';

/**
 * Product localization was removed along with the per-language product text maps.
 * Localized product pages render the English record; non-EN pages fold to the EN
 * canonical via `fold-untranslated-canonical`.
 */
export function localizeProduct(product: ProductRecord, _locale: string): ProductRecord {
  return product;
}

export function getLocalizedProducts(_locale: string): ProductRecord[] {
  return products;
}
