/**
 * Every item of a paged API list. The API caps a page at 60, so asking once can silently drop the
 * rest. Null when any page cannot be read: a partial list would drop items just as silently.
 */
export async function allPages<T>(
  get: (page: number) => Promise<{ items: T[]; total: number } | null>,
): Promise<T[] | null> {
  const first = await get(1);
  if (!first) return null;
  const items = [...first.items];
  for (let page = 2; items.length < first.total; page += 1) {
    const next = await get(page);
    if (!next) return null;
    if (!next.items.length) break;
    items.push(...next.items);
  }
  return items;
}
