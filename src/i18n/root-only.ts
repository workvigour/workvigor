export const ROOT_ONLY_ROUTES = ['/internal', '/login', '/register', '/404', '/customer-support', '/shipping-returns'];

export function isRootOnlyRoute(pathWithoutLang: string): boolean {
  return ROOT_ONLY_ROUTES.some((p) => pathWithoutLang === p || pathWithoutLang.startsWith(p + '/'));
}
