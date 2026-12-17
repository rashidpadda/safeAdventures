/**
 * Filtering, sorting and per-option counts for the category listing (desert safaris).
 * Pure and framework free, so it is unit tested. Everything is derived from catalog data;
 * nothing here knows a price, a name or a count from the design boards.
 */

/** Trip-type chips, in display order. Camel, dinner and trips have no chip and appear under "All" only (Q21). */
export const CHIP_KEYS = [
  'evening',
  'morning',
  'overnight',
  'private',
  'balloon',
  'adventure',
] as const;
export type ChipKey = (typeof CHIP_KEYS)[number];

export const DURATION_KEYS = ['short', 'half', 'overnight'] as const;
export type DurationKey = (typeof DURATION_KEYS)[number];

export const STYLE_KEYS = ['shared', 'private', 'vip'] as const;
export type StyleKey = (typeof STYLE_KEYS)[number];

/** Rating thresholds, highest first. "4.5" means 4.5 and up. */
export const RATING_KEYS = ['4.5', '4.0'] as const;
export type RatingKey = (typeof RATING_KEYS)[number];

export const TOGGLE_KEYS = ['freeCancellation', 'instant', 'hotelPickup'] as const;
export type ToggleKey = (typeof TOGGLE_KEYS)[number];

export const SORT_KEYS = ['recommended', 'priceAsc', 'priceDesc', 'rating', 'duration'] as const;
export type SortKey = (typeof SORT_KEYS)[number];

/** The fields of a catalog card the listing needs. A catalog `Card` satisfies this. */
export interface ListingItem {
  slug: string;
  durationMinutes: number;
  /** Lowest adult price in AED minor units. */
  fromPriceMinor: number;
  ratingAvg: number;
  ratingCount: number;
  confirmationType: 'instant' | 'on_request';
  freeCancellation: boolean;
  /** Variant kinds offered by the product. */
  kinds: readonly string[];
  safari?: { section: string } | null;
  /** True when the catalog lists real hotel pickup. Left undefined when the data does not say (Q22). */
  hotelPickup?: boolean;
}

export interface ListingFilters {
  /** One trip-type chip, or null for "All". */
  chip: ChipKey | null;
  /** Price per person in AED minor units; null means no bound. */
  priceMin: number | null;
  priceMax: number | null;
  durations: DurationKey[];
  styles: StyleKey[];
  ratings: RatingKey[];
  toggles: ToggleKey[];
}

export const EMPTY_FILTERS: ListingFilters = {
  chip: null,
  priceMin: null,
  priceMax: null,
  durations: [],
  styles: [],
  ratings: [],
  toggles: [],
};

/** The groups counts are computed for. A group's own selection never narrows its own counts. */
export type FilterGroup = 'chip' | 'price' | 'duration' | 'style' | 'rating' | 'toggle';

/** Which chip a product sits under, or null when it only appears under "All". */
export function categoryChip(item: Pick<ListingItem, 'safari'>): ChipKey | null {
  switch (item.safari?.section) {
    case 'evening':
    case 'morning':
    case 'overnight':
    case 'private':
    case 'balloon':
      return item.safari.section;
    case 'buggy':
    case 'quad':
      return 'adventure';
    default:
      return null;
  }
}

/** Up to 4 hours, 4 to 7 hours, overnight (12 hours or more). Durations in between match no bucket. */
export function durationBucket(minutes: number): DurationKey | null {
  if (minutes <= 240) return 'short';
  if (minutes <= 420) return 'half';
  if (minutes >= 720) return 'overnight';
  return null;
}

/** Styles the product offers, in the fixed order shared, private, vip. */
export function itemStyles(item: Pick<ListingItem, 'kinds'>): StyleKey[] {
  return STYLE_KEYS.filter((style) => item.kinds.includes(style));
}

function matchesToggle(item: ListingItem, toggle: ToggleKey): boolean {
  if (toggle === 'freeCancellation') return item.freeCancellation;
  if (toggle === 'instant') return item.confirmationType === 'instant';
  return item.hotelPickup === true;
}

function matchesGroup(item: ListingItem, filters: ListingFilters, group: FilterGroup): boolean {
  switch (group) {
    case 'chip':
      return filters.chip === null || categoryChip(item) === filters.chip;
    case 'price':
      return (
        (filters.priceMin === null || item.fromPriceMinor >= filters.priceMin) &&
        (filters.priceMax === null || item.fromPriceMinor <= filters.priceMax)
      );
    case 'duration': {
      if (!filters.durations.length) return true;
      const bucket = durationBucket(item.durationMinutes);
      return bucket !== null && filters.durations.includes(bucket);
    }
    case 'style':
      return !filters.styles.length || itemStyles(item).some((s) => filters.styles.includes(s));
    case 'rating':
      // Several thresholds are a union, so the lowest one decides.
      return (
        !filters.ratings.length ||
        item.ratingAvg >= Math.min(...filters.ratings.map((key) => Number(key)))
      );
    case 'toggle':
      return filters.toggles.every((toggle) => matchesToggle(item, toggle));
  }
}

const GROUPS: readonly FilterGroup[] = ['chip', 'price', 'duration', 'style', 'rating', 'toggle'];

/** Items that pass every group except `skip` (used for per-option counts). Keeps the input order. */
export function applyFilters<T extends ListingItem>(
  items: readonly T[],
  filters: ListingFilters,
  skip?: FilterGroup,
): T[] {
  return items.filter((item) =>
    GROUPS.every((group) => group === skip || matchesGroup(item, filters, group)),
  );
}

/** Stable sort; `recommended` keeps the catalog order. Input is not mutated. */
export function sortItems<T extends ListingItem>(items: readonly T[], sort: SortKey): T[] {
  const indexed = items.map((item, index) => ({ item, index }));
  indexed.sort((a, b) => {
    let diff = 0;
    if (sort === 'priceAsc') diff = a.item.fromPriceMinor - b.item.fromPriceMinor;
    else if (sort === 'priceDesc') diff = b.item.fromPriceMinor - a.item.fromPriceMinor;
    else if (sort === 'rating')
      diff = b.item.ratingAvg - a.item.ratingAvg || b.item.ratingCount - a.item.ratingCount;
    else if (sort === 'duration') diff = a.item.durationMinutes - b.item.durationMinutes;
    return diff || a.index - b.index;
  });
  return indexed.map(({ item }) => item);
}

export interface ListingCounts {
  /** Chip counts; `all` is "All safaris". */
  chips: Record<ChipKey | 'all', number>;
  durations: Record<DurationKey, number>;
  styles: Record<StyleKey, number>;
  ratings: Record<RatingKey, number>;
  toggles: Record<ToggleKey, number>;
}

/** How many items each option would show, given every OTHER active group. */
export function countOptions(
  items: readonly ListingItem[],
  filters: ListingFilters,
): ListingCounts {
  const byChip = applyFilters(items, filters, 'chip');
  const byDuration = applyFilters(items, filters, 'duration');
  const byStyle = applyFilters(items, filters, 'style');
  const byRating = applyFilters(items, filters, 'rating');
  const byToggle = applyFilters(items, filters, 'toggle');
  const tally = <K extends string>(
    list: ListingItem[],
    keys: readonly K[],
    has: (i: ListingItem, k: K) => boolean,
  ) =>
    Object.fromEntries(keys.map((key) => [key, list.filter((i) => has(i, key)).length])) as Record<
      K,
      number
    >;
  return {
    chips: {
      all: byChip.length,
      ...tally(byChip, CHIP_KEYS, (i, k) => categoryChip(i) === k),
    },
    durations: tally(byDuration, DURATION_KEYS, (i, k) => durationBucket(i.durationMinutes) === k),
    styles: tally(byStyle, STYLE_KEYS, (i, k) => itemStyles(i).includes(k)),
    ratings: tally(byRating, RATING_KEYS, (i, k) => i.ratingAvg >= Number(k)),
    toggles: tally(byToggle, TOGGLE_KEYS, (i, k) => matchesToggle(i, k)),
  };
}

/** A removable filter tag for the results header. `value` is the option key (or a bound label key). */
export interface ActiveFilter {
  group: FilterGroup;
  value: string;
}

/** Active filters in display order: chip, price, duration, style, rating, toggles. */
export function activeFilters(filters: ListingFilters): ActiveFilter[] {
  const out: ActiveFilter[] = [];
  if (filters.chip) out.push({ group: 'chip', value: filters.chip });
  if (filters.priceMin !== null || filters.priceMax !== null)
    out.push({ group: 'price', value: 'range' });
  for (const value of filters.durations) out.push({ group: 'duration', value });
  for (const value of filters.styles) out.push({ group: 'style', value });
  for (const value of filters.ratings) out.push({ group: 'rating', value });
  for (const value of filters.toggles) out.push({ group: 'toggle', value });
  return out;
}

/** Returns new filters without the given active filter. */
export function removeFilter(filters: ListingFilters, tag: ActiveFilter): ListingFilters {
  switch (tag.group) {
    case 'chip':
      return { ...filters, chip: null };
    case 'price':
      return { ...filters, priceMin: null, priceMax: null };
    case 'duration':
      return { ...filters, durations: filters.durations.filter((v) => v !== tag.value) };
    case 'style':
      return { ...filters, styles: filters.styles.filter((v) => v !== tag.value) };
    case 'rating':
      return { ...filters, ratings: filters.ratings.filter((v) => v !== tag.value) };
    case 'toggle':
      return { ...filters, toggles: filters.toggles.filter((v) => v !== tag.value) };
  }
}

/** Adds the value when absent, removes it when present. */
export function toggleValue<T extends string>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/** Slug of the "Most popular" card: highest review count among rated items, first in order on ties. */
export function mostPopularSlug(items: readonly ListingItem[]): string | null {
  let best: ListingItem | null = null;
  for (const item of items) {
    if (item.ratingCount >= 1 && (!best || item.ratingCount > best.ratingCount)) best = item;
  }
  return best?.slug ?? null;
}

/**
 * True when a seed product lists real hotel pickup: a pickup zone that is not a "no pickup" note
 * (one product lists "No hotel pickup on this session."). Stopgap until the catalog gets a real
 * `hotelPickup` field (planned for M13); change the rule here only.
 */
export function seedHasHotelPickup(product: { pickupZones: readonly { en: string }[] }): boolean {
  return product.pickupZones.some((zone) => !/^no\b/i.test(zone.en.trim()));
}

/** Toggles worth showing: Hotel pickup is hidden while no item in the list carries the flag. */
export function availableToggles(items: readonly ListingItem[]): ToggleKey[] {
  const anyPickup = items.some((item) => item.hotelPickup === true);
  return TOGGLE_KEYS.filter((key) => key !== 'hotelPickup' || anyPickup);
}
