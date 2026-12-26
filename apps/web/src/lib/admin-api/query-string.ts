/** The filters that are set, as a query string: the API refuses an empty one. Pure. */
export function queryString(filters: object): string {
  const set = Object.entries(filters).filter(([, value]) => value !== undefined && value !== '');
  const query = new URLSearchParams(set.map(([name, value]) => [name, String(value)])).toString();
  return query ? `?${query}` : '';
}
