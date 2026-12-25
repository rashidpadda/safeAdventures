'use client';

import type { Localized } from '@safeadventures/shared';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import {
  EMPTY_FILTERS,
  activeFilters,
  applyFilters,
  countOptions,
  mostPopularSlug,
  removeFilter,
  sortItems,
  type ActiveFilter,
  type ListingCounts,
  type ListingFilters,
  type ListingItem,
  type SortKey,
} from '@/lib/listing-filters';

/** One product in the listing: filterable fields plus what its card shows. All derived from the catalog. */
export interface ListingEntry extends ListingItem {
  title: Localized;
  imageKey: string;
  categorySlug: string;
  /** First pickup time of the product (for example "08:00"), when the catalog has one. */
  pickup: string | null;
  /** Everything included, in catalog order. The card shows the first three. */
  includes: Localized[];
  /** Optional extra line without a tick. */
  note?: Localized;
  /** Short label on the photo, such as "Best value". */
  label?: Localized;
}

/** Price slider step, in AED. */
export const PRICE_STEP = 10;

interface ListingContextValue {
  entries: readonly ListingEntry[];
  filters: ListingFilters;
  setFilters: Dispatch<SetStateAction<ListingFilters>>;
  sort: SortKey;
  setSort: (sort: SortKey) => void;
  date: string;
  pax: number;
  setTrip: (trip: { date: string; pax: number }) => void;
  /** Filtered and sorted. */
  visible: ListingEntry[];
  counts: ListingCounts;
  tags: ActiveFilter[];
  removeTag: (tag: ActiveFilter) => void;
  clearAll: () => void;
  /** Whole-AED slider bounds from the data, or null when there is nothing to slide. */
  priceBounds: [number, number] | null;
  popularSlug: string | null;
}

const ListingContext = createContext<ListingContextValue | null>(null);

export function useListing(): ListingContextValue {
  const value = useContext(ListingContext);
  if (!value) throw new Error('useListing must be used inside ListingProvider');
  return value;
}

/** Holds the filter, sort and trip state for the category page; every listing part reads it. */
export function ListingProvider({
  entries,
  initialDate = '',
  initialPax = 2,
  children,
}: {
  entries: readonly ListingEntry[];
  initialDate?: string;
  initialPax?: number;
  children: ReactNode;
}) {
  const [filters, setFilters] = useState<ListingFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortKey>('recommended');
  const [trip, setTripState] = useState({ date: initialDate, pax: initialPax });

  const visible = useMemo(
    () => sortItems(applyFilters(entries, filters), sort),
    [entries, filters, sort],
  );
  const counts = useMemo(() => countOptions(entries, filters), [entries, filters]);
  const tags = useMemo(() => activeFilters(filters), [filters]);
  const priceBounds = useMemo<[number, number] | null>(() => {
    if (!entries.length) return null;
    const aed = entries.map((entry) => entry.fromPriceMinor / 100);
    const low = Math.floor(Math.min(...aed) / PRICE_STEP) * PRICE_STEP;
    const high = Math.ceil(Math.max(...aed) / PRICE_STEP) * PRICE_STEP;
    return high > low ? [low, high] : null;
  }, [entries]);
  const popularSlug = useMemo(() => mostPopularSlug(entries), [entries]);

  const removeTag = useCallback(
    (tag: ActiveFilter) => setFilters((current) => removeFilter(current, tag)),
    [],
  );
  const clearAll = useCallback(() => setFilters(EMPTY_FILTERS), []);
  const setTrip = useCallback((next: { date: string; pax: number }) => setTripState(next), []);

  const value: ListingContextValue = {
    entries,
    filters,
    setFilters,
    sort,
    setSort,
    date: trip.date,
    pax: trip.pax,
    setTrip,
    visible,
    counts,
    tags,
    removeTag,
    clearAll,
    priceBounds,
    popularSlug,
  };
  return <ListingContext.Provider value={value}>{children}</ListingContext.Provider>;
}
