/**
 * Guide lookups for templates that render a guide record outside the guide page
 * itself (`/faq` related links, `/products/*` related-guide cards).
 *
 * `GUIDE_L10N` holds the hand-maintained translations and `GUIDE_L10N_MT` the
 * machine translations for the newer locales. Both cover every guide for the
 * 33 non-English locales; the English record stays the fallback so a missing
 * entry can never blank the UI.
 */
import { GUIDE_L10N, type GuideL10n } from './guides-l10n';
import { GUIDE_L10N_MT } from './guides-l10n-mt';

/** Localized guide record, or `undefined` for English / unknown locales. */
export function guideL10n(lang: string | undefined, slug: string): GuideL10n | undefined {
  if (!lang || lang === 'en') return undefined;
  return GUIDE_L10N[lang]?.[slug] ?? GUIDE_L10N_MT[lang]?.[slug];
}

/** Localized guide title with the English title as fallback. */
export function guideTitle(lang: string | undefined, slug: string, fallback: string): string {
  return guideL10n(lang, slug)?.title || fallback;
}

/** Localized guide description with the English description as fallback. */
export function guideDescription(lang: string | undefined, slug: string, fallback: string): string {
  return guideL10n(lang, slug)?.description || fallback;
}
