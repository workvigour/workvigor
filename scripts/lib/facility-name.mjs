/**
 * The facility's brand name — `workvigor Qingdao Manufacturing Hub` — survives the
 * machine-translation engines because they treat it as a proper noun. That leaves the
 * English name inside otherwise localized sentences (`… marka fabryczna workvigor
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
    nom: 'مجمع تصنيع workvigor في تشينغداو',
    bare: 'مجمع تصنيع workvigor في تشينغداو',
    gen: 'مجمع تصنيع workvigor في تشينغداو',
  },
  bg: {
    nom: 'производственият център на workvigor в Циндао',
    bare: 'производственият център на workvigor в Циндао',
    gen: 'производствен център на workvigor в Циндао',
  },
  cs: {
    nom: 'výrobní centrum workvigor Qingdao',
    bare: 'výrobní centrum workvigor Qingdao',
    gen: 'výrobního centra workvigor Qingdao',
  },
  da: {
    nom: 'workvigors produktionshub i Qingdao',
    bare: 'workvigors produktionshub i Qingdao',
    gen: 'workvigors produktionshub i Qingdao',
  },
  de: {
    nom: 'das Fertigungszentrum workvigor Qingdao',
    bare: 'Fertigungszentrum workvigor Qingdao',
    gen: 'Fertigungszentrums workvigor Qingdao',
  },
  el: {
    nom: 'το εργοστάσιο της workvigor στο Qingdao',
    bare: 'εργοστάσιο της workvigor στο Qingdao',
    gen: 'εργοστασίου της workvigor στο Qingdao',
  },
  es: {
    nom: 'el Centro de fabricación workvigor Qingdao',
    bare: 'Centro de fabricación workvigor Qingdao',
    gen: 'Centro de fabricación workvigor Qingdao',
  },
  et: {
    nom: 'workvigor Qingdao tootmiskeskus',
    bare: 'workvigor Qingdao tootmiskeskus',
    gen: 'workvigor Qingdao tootmiskeskuse',
  },
  fi: {
    nom: 'workvigorin Qingdaon tuotantokeskus',
    bare: 'workvigorin Qingdaon tuotantokeskus',
    gen: 'workvigorin Qingdaon tuotantokeskuksen',
  },
  fr: {
    nom: 'le Pôle de fabrication workvigor Qingdao',
    bare: 'Pôle de fabrication workvigor Qingdao',
    gen: 'Pôle de fabrication workvigor Qingdao',
  },
  hr: {
    nom: 'proizvodno središte workvigor Qingdao',
    bare: 'proizvodno središte workvigor Qingdao',
    gen: 'proizvodnog središta workvigor Qingdao',
  },
  hu: {
    nom: 'az workvigor Qingdao-i gyártóközpont',
    bare: 'workvigor Qingdao-i gyártóközpont',
    gen: 'workvigor Qingdao-i gyártóközpont',
  },
  id: {
    nom: 'Pusat Manufaktur workvigor Qingdao',
    bare: 'Pusat Manufaktur workvigor Qingdao',
    gen: 'Pusat Manufaktur workvigor Qingdao',
  },
  it: {
    nom: 'lo stabilimento workvigor di Qingdao',
    bare: 'stabilimento workvigor di Qingdao',
    gen: 'stabilimento workvigor di Qingdao',
  },
  lt: {
    nom: 'workvigor Qingdao gamybos centras',
    bare: 'workvigor Qingdao gamybos centras',
    gen: 'workvigor Qingdao gamybos centro',
  },
  lv: { nom: 'workvigor Qingdao ražotne', bare: 'workvigor Qingdao ražotne', gen: 'workvigor Qingdao ražotnes' },
  ms: {
    nom: 'Hab Pengilangan workvigor Qingdao',
    bare: 'Hab Pengilangan workvigor Qingdao',
    gen: 'Hab Pengilangan workvigor Qingdao',
  },
  nl: {
    nom: 'het productiecentrum van workvigor in Qingdao',
    bare: 'productiehub van workvigor in Qingdao',
    gen: 'productiecentrum van workvigor in Qingdao',
  },
  no: {
    nom: 'workvigors produksjonshub i Qingdao',
    bare: 'workvigors produksjonshub i Qingdao',
    gen: 'workvigors produksjonshub i Qingdao',
  },
  pl: {
    nom: 'centrum produkcyjne workvigor w Qingdao',
    bare: 'centrum produkcyjne workvigor w Qingdao',
    gen: 'centrum produkcyjnego workvigor w Qingdao',
  },
  pt: {
    nom: 'o Polo de Manufatura da workvigor em Qingdao',
    bare: 'Polo de Manufatura da workvigor em Qingdao',
    gen: 'Polo de Manufatura da workvigor em Qingdao',
  },
  ro: {
    nom: 'centrul de producție workvigor din Qingdao',
    bare: 'centrul de producție workvigor din Qingdao',
    gen: 'centrului de producție workvigor din Qingdao',
  },
  ru: {
    nom: 'производственный центр workvigor в Циндао',
    bare: 'производственный центр workvigor в Циндао',
    gen: 'производственного центра workvigor в Циндао',
  },
  sk: {
    nom: 'výrobné centrum workvigor Qingdao',
    bare: 'výrobné centrum workvigor Qingdao',
    gen: 'výrobného centra workvigor Qingdao',
  },
  sl: {
    nom: 'proizvodno središče workvigor Qingdao',
    bare: 'proizvodno središče workvigor Qingdao',
    gen: 'proizvodnega središča workvigor Qingdao',
  },
  sr: {
    nom: 'proizvodni centar workvigor u Qingdaou',
    bare: 'proizvodni centar workvigor u Qingdaou',
    gen: 'proizvodnog centra workvigor u Qingdaou',
  },
  sv: {
    nom: 'workvigors tillverkningshub i Qingdao',
    bare: 'workvigors tillverkningshub i Qingdao',
    gen: 'workvigors tillverkningshub i Qingdao',
  },
  th: { nom: 'โรงงาน workvigor ใน Qingdao', bare: 'โรงงาน workvigor ใน Qingdao', gen: 'โรงงาน workvigor ใน Qingdao' },
  tl: {
    nom: 'ang Sentro ng Paggawa ng workvigor sa Qingdao',
    bare: 'Sentro ng Paggawa ng workvigor sa Qingdao',
    gen: 'Sentro ng Paggawa ng workvigor sa Qingdao',
  },
};

/** Article that introduces the name and has to agree with the localized noun. */
const ARTICLE_FIXES = {
  it: [['del stabilimento', 'dello stabilimento']],
  hu: [
    [' a workvigor Qingdao-i', ' az workvigor Qingdao-i'],
    ['az az ', 'az '],
  ],
  nl: [
    ['van de productiecentrum', 'van het productiecentrum'],
    ['het productiehub van workvigor', 'de productiehub van workvigor'],
  ],
};

// The leading `[QK]` (not `K?ing`) matters: a bare `Qingdao Manufacturing Hub` would
// otherwise match from the inner `ingdao` and leave a stray `Q` behind. The MT engine
// also emits `Kingdao` now and then, which the same class covers.
const NAME_RE = /(?:workvigor\s+)?[QK]ingdao\s+Manufacturing Hub/g;

/**
 * Engine artefacts that show up next to the brand name. Bing drops the space in
 * `workvigor LLC` when the pair is masked as one token, and misspells the city as
 * `Kingdao` in a few locales.
 */
const ENGINE_FIXES = [
  [/\bworkvigor(?=(?:LLC|Ltd|Inc|GmbH|SIA|Oy|AB)\b)/g, 'workvigor '],
  // The engine misspells the city; no trailing boundary so inflections ("Kingdaoa") are caught.
  [/Kingdao/g, 'Qingdao'],
  // The engine occasionally glues the next sentence on ("… gyártóbázissal.workvigor LLC …").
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
