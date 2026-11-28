/**
 * Per-locale text for JSON-LD blocks that are rendered from code.
 *
 * Keys are the English source strings (see `jsonld-en.ts`). Anything missing falls
 * back to English at runtime, so a partial map never breaks the graph.
 */

/** Hand-fixed entries that win over the English fallback. */
const JSONLD_L10N_OVERRIDES: Record<string, Record<string, string>> = {};

/** Localize one JSON-LD text value; unknown locales/strings fall back to English. */
export function ldText(text: string | null | undefined, lang?: string | null): string {
  if (!text) return text ?? '';
  if (!lang || lang === 'en') return text;
  return JSONLD_L10N_OVERRIDES[lang]?.[text] ?? text;
}

/** Localize every entry of a JSON-LD string list (`knowsAbout`, `areaServed`, …). */
export function ldList(items: readonly string[] | null | undefined, lang?: string | null): string[] {
  return (items ?? []).map((item) => ldText(item, lang));
}

/** Localize the `name` / `description` pair of a `Service` / `ItemList` sub-item. */
export function ldItems<T extends { name: string; description?: string }>(
  items: readonly T[] | null | undefined,
  lang?: string | null
): T[] {
  return (items ?? []).map((item) => ({
    ...item,
    name: ldText(item.name, lang),
    ...(item.description === undefined ? {} : { description: ldText(item.description, lang) }),
  }));
}
