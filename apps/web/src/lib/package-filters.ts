/** Filtering and sorting for the home "Who is coming?" package chips. Pure, so it is unit tested. */

export type AudienceFilter = 'all' | string;
export type PackageSort = 'popular' | 'priceAsc' | 'priceDesc';

export interface FilterablePackage {
  audiences: readonly string[];
  /** From price in AED minor units; undefined when the catalog has no price. */
  priceMinor?: number;
  popular?: boolean;
}

/** `all` returns every package; otherwise only those tagged for the audience. Order is kept. */
export function filterPackages<T extends FilterablePackage>(
  list: readonly T[],
  audience: AudienceFilter,
): T[] {
  if (audience === 'all') return [...list];
  return list.filter((item) => item.audiences.includes(audience));
}

/** Stable sort. Packages without a price always go last. `popular` keeps the original order, popular first. */
export function sortPackages<T extends FilterablePackage>(
  list: readonly T[],
  sort: PackageSort,
): T[] {
  const indexed = list.map((item, index) => ({ item, index }));
  const price = (item: T, fallback: number) => item.priceMinor ?? fallback;
  indexed.sort((a, b) => {
    if (sort === 'priceAsc') {
      return price(a.item, Infinity) - price(b.item, Infinity) || a.index - b.index;
    }
    if (sort === 'priceDesc') {
      return price(b.item, -Infinity) - price(a.item, -Infinity) || a.index - b.index;
    }
    return Number(!!b.item.popular) - Number(!!a.item.popular) || a.index - b.index;
  });
  return indexed.map(({ item }) => item);
}

/** Audiences that at least one package has, in the given order (so an empty chip is never shown). */
export function availableAudiences(
  list: readonly FilterablePackage[],
  order: readonly string[],
): string[] {
  return order.filter((audience) => list.some((item) => item.audiences.includes(audience)));
}
