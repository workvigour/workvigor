/**
 * The facility's brand name — `Aquafarer Qingdao Manufacturing Hub` — survives the
 * machine-translation engines because they treat it as a proper noun. That leaves the
 * English name inside otherwise localized sentences (`… marka fabryczna Aquafarer
 * Qingdao Manufacturing Hub`, `… mientras Qingdao Manufacturing Hub produce …`).
 *
 * The name is a *translatable* brand in this project: the `home.factory.tagline` UI key
 * already ships a localized version for every locale, so the prose and the FAQ answers
 * must agree with it. The generators (`translate-page-strings.ts`,
 * `translate-faq-l10n.mjs`, `translate-jsonld-l10n.ts`) run every translated value through
 * `localizeFacilityName(text, lang, form)` right before writing the `*-mt` map, so a
 * regeneration can never reintroduce the English name.
 *
 * `form` picks the grammatical case the surrounding sentence needs:
 *  - `gen`  — after "brand of the …" (warranty / trade-terms sentence),
 *  - `bare` — subject or parenthetical slot ("… while <name> produces", "(LLC, USA & <name>)"),
 *  - `nom`  — standalone noun with its article, when the sentence has none.
 *
 * The article fix-ups at the bottom handle the handful of locales where the article that
 * introduces the name has to agree with the localized noun (it `del` → `dello`,
 * hu `a` → `az`, nl `de`/`het`).
 */

export const FACILITY_NAME = {
  ar: {
    nom: 'مجمع تصنيع Aquafarer في تشينغداو',
    bare: 'مجمع تصنيع Aquafarer في تشينغداو',
    gen: 'مجمع تصنيع Aquafarer في تشينغداو',
  },
  bg: {
    nom: 'производственият център на Aquafarer в Циндао',
    bare: 'производственият център на Aquafarer в Циндао',
    gen: 'производствен център на Aquafarer в Циндао',
  },
  cs: {
    nom: 'výrobní centrum Aquafarer Qingdao',
    bare: 'výrobní centrum Aquafarer Qingdao',
    gen: 'výrobního centra Aquafarer Qingdao',
  },
  da: {
    nom: 'Aquafarers produktionshub i Qingdao',
    bare: 'Aquafarers produktionshub i Qingdao',
    gen: 'Aquafarers produktionshub i Qingdao',
  },
  de: {
    nom: 'das Fertigungszentrum Aquafarer Qingdao',
    bare: 'Fertigungszentrum Aquafarer Qingdao',
    gen: 'Fertigungszentrums Aquafarer Qingdao',
  },
  el: {
    nom: 'το εργοστάσιο της Aquafarer στο Qingdao',
    bare: 'εργοστάσιο της Aquafarer στο Qingdao',
    gen: 'εργοστασίου της Aquafarer στο Qingdao',
  },
  es: {
    nom: 'el Centro de fabricación Aquafarer Qingdao',
    bare: 'Centro de fabricación Aquafarer Qingdao',
    gen: 'Centro de fabricación Aquafarer Qingdao',
  },
  et: {
    nom: 'Aquafarer Qingdao tootmiskeskus',
    bare: 'Aquafarer Qingdao tootmiskeskus',
    gen: 'Aquafarer Qingdao tootmiskeskuse',
  },
  fi: {
    nom: 'Aquafarerin Qingdaon tuotantokeskus',
    bare: 'Aquafarerin Qingdaon tuotantokeskus',
    gen: 'Aquafarerin Qingdaon tuotantokeskuksen',
  },
  fr: {
    nom: 'le Pôle de fabrication Aquafarer Qingdao',
    bare: 'Pôle de fabrication Aquafarer Qingdao',
    gen: 'Pôle de fabrication Aquafarer Qingdao',
  },
  hr: {
    nom: 'proizvodno središte Aquafarer Qingdao',
    bare: 'proizvodno središte Aquafarer Qingdao',
    gen: 'proizvodnog središta Aquafarer Qingdao',
  },
  hu: {
    nom: 'az Aquafarer Qingdao-i gyártóközpont',
    bare: 'Aquafarer Qingdao-i gyártóközpont',
    gen: 'Aquafarer Qingdao-i gyártóközpont',
  },
  id: {
    nom: 'Pusat Manufaktur Aquafarer Qingdao',
    bare: 'Pusat Manufaktur Aquafarer Qingdao',
    gen: 'Pusat Manufaktur Aquafarer Qingdao',
  },
  it: {
    nom: 'lo stabilimento Aquafarer di Qingdao',
    bare: 'stabilimento Aquafarer di Qingdao',
    gen: 'stabilimento Aquafarer di Qingdao',
  },
  lt: {
    nom: 'Aquafarer Qingdao gamybos centras',
    bare: 'Aquafarer Qingdao gamybos centras',
    gen: 'Aquafarer Qingdao gamybos centro',
  },
  lv: { nom: 'Aquafarer Qingdao ražotne', bare: 'Aquafarer Qingdao ražotne', gen: 'Aquafarer Qingdao ražotnes' },
  ms: {
    nom: 'Hab Pengilangan Aquafarer Qingdao',
    bare: 'Hab Pengilangan Aquafarer Qingdao',
    gen: 'Hab Pengilangan Aquafarer Qingdao',
  },
  nl: {
    nom: 'het productiecentrum van Aquafarer in Qingdao',
    bare: 'productiehub van Aquafarer in Qingdao',
    gen: 'productiecentrum van Aquafarer in Qingdao',
  },
  no: {
    nom: 'Aquafarers produksjonshub i Qingdao',
    bare: 'Aquafarers produksjonshub i Qingdao',
    gen: 'Aquafarers produksjonshub i Qingdao',
  },
  pl: {
    nom: 'centrum produkcyjne Aquafarer w Qingdao',
    bare: 'centrum produkcyjne Aquafarer w Qingdao',
    gen: 'centrum produkcyjnego Aquafarer w Qingdao',
  },
  pt: {
    nom: 'o Polo de Manufatura da Aquafarer em Qingdao',
    bare: 'Polo de Manufatura da Aquafarer em Qingdao',
    gen: 'Polo de Manufatura da Aquafarer em Qingdao',
  },
  ro: {
    nom: 'centrul de producție Aquafarer din Qingdao',
    bare: 'centrul de producție Aquafarer din Qingdao',
    gen: 'centrului de producție Aquafarer din Qingdao',
  },
  ru: {
    nom: 'производственный центр Aquafarer в Циндао',
    bare: 'производственный центр Aquafarer в Циндао',
    gen: 'производственного центра Aquafarer в Циндао',
  },
  sk: {
    nom: 'výrobné centrum Aquafarer Qingdao',
    bare: 'výrobné centrum Aquafarer Qingdao',
    gen: 'výrobného centra Aquafarer Qingdao',
  },
  sl: {
    nom: 'proizvodno središče Aquafarer Qingdao',
    bare: 'proizvodno središče Aquafarer Qingdao',
    gen: 'proizvodnega središča Aquafarer Qingdao',
  },
  sr: {
    nom: 'proizvodni centar Aquafarer u Qingdaou',
    bare: 'proizvodni centar Aquafarer u Qingdaou',
    gen: 'proizvodnog centra Aquafarer u Qingdaou',
  },
  sv: {
    nom: 'Aquafarers tillverkningshub i Qingdao',
    bare: 'Aquafarers tillverkningshub i Qingdao',
    gen: 'Aquafarers tillverkningshub i Qingdao',
  },
  th: { nom: 'โรงงาน Aquafarer ใน Qingdao', bare: 'โรงงาน Aquafarer ใน Qingdao', gen: 'โรงงาน Aquafarer ใน Qingdao' },
  tl: {
    nom: 'ang Sentro ng Paggawa ng Aquafarer sa Qingdao',
    bare: 'Sentro ng Paggawa ng Aquafarer sa Qingdao',
    gen: 'Sentro ng Paggawa ng Aquafarer sa Qingdao',
  },
};

/** Article that introduces the name and has to agree with the localized noun. */
const ARTICLE_FIXES = {
  it: [['del stabilimento', 'dello stabilimento']],
  hu: [
    [' a Aquafarer Qingdao-i', ' az Aquafarer Qingdao-i'],
    ['az az ', 'az '],
  ],
  nl: [
    ['van de productiecentrum', 'van het productiecentrum'],
    ['het productiehub van Aquafarer', 'de productiehub van Aquafarer'],
  ],
};

// The leading `[QK]` (not `K?ing`) matters: a bare `Qingdao Manufacturing Hub` would
// otherwise match from the inner `ingdao` and leave a stray `Q` behind. The MT engine
// also emits `Kingdao` now and then, which the same class covers.
const NAME_RE = /(?:Aquafarer\s+)?[QK]ingdao\s+Manufacturing Hub/g;

/**
 * Engine artefacts that show up next to the brand name. Bing drops the space in
 * `Aquafarer LLC` when the pair is masked as one token, and misspells the city as
 * `Kingdao` in a few locales.
 */
const ENGINE_FIXES = [
  [/\bAquafarer(?=(?:LLC|Ltd|Inc|GmbH|SIA|Oy|AB)\b)/g, 'Aquafarer '],
  // The engine misspells the city; no trailing boundary so inflections ("Kingdaoa") are caught.
  [/Kingdao/g, 'Qingdao'],
  // The engine occasionally glues the next sentence on ("… gyártóbázissal.Aquafarer LLC …").
  [/([\p{Ll}])([.!?])(?=\p{Lu})/gu, '$1$2 '],
  [/ {2,}/g, ' '],
];

/**
 * Replace the English facility name with its localized form. Unknown locales and texts
 * without the name are returned unchanged, so this is safe to run on every string.
 */
export function localizeFacilityName(text, lang, form = 'bare') {
  if (typeof text !== 'string' || !text) return text;
  let out = text;
  for (const [re, to] of ENGINE_FIXES) out = out.replace(re, to);
  const forms = FACILITY_NAME[lang];
  if (!forms) return out;
  NAME_RE.lastIndex = 0;
  if (!NAME_RE.test(out)) return out;
  const name = forms[form] || forms.bare;
  out = out.replace(NAME_RE, name);
  for (const [from, to] of ARTICLE_FIXES[lang] || []) out = out.split(from).join(to);
  return out;
}

/** Same substitution for every value of a flat `{ key: text }` map. */
export function localizeFacilityNameMap(map, lang, form = 'bare') {
  const out = {};
  for (const [key, value] of Object.entries(map)) out[key] = localizeFacilityName(value, lang, form);
  return out;
}
