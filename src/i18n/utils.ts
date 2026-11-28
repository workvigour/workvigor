import { defaultLang, languages } from './config';
import { canonicalHref } from './routing';

export function getLangFromUrl(url: URL): string {
  const [, lang] = url.pathname.split('/');
  if (lang && lang in languages) return lang;
  return defaultLang;
}

export function removeLang(path: string): string {
  const parts = path.split('/').filter(Boolean);
  if (parts.length > 0 && parts[0] in languages) {
    return '/' + parts.slice(1).join('/');
  }
  return path.startsWith('/') ? path : '/' + path;
}

export function localizePath(path: string, lang: string): string {
  // The default language (en) is served at the root — /en/ 308-redirects to /.
  // Always map English to the root-level URL so hreflang anchors don't point to
  // a redirect (Google ignores hreflang entries whose URLs redirect).
  if (lang === defaultLang) return canonicalHref(removeLang(path));
  const hasTrailingSlash = path.endsWith('/');
  const clean = path.startsWith('/') ? path.slice(1) : path;
  const base = '/' + lang + '/' + clean;
  return canonicalHref(hasTrailingSlash && !base.endsWith('/') ? base + '/' : base);
}
