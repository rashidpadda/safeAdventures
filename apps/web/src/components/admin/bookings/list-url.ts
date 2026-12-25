/** The bookings filters live in the address, so reload and back keep them. */
import { orderListQuerySchema, type OrderListQuery } from '@safeadventures/shared';

const KEYS = ['q', 'tab', 'tripFrom', 'tripTo', 'productId', 'sort', 'page'] as const;
const DEFAULTS = orderListQuerySchema.parse({});

export type ListFilters = OrderListQuery;

/** Values are added one at a time: one that the contract refuses is left at its default. */
export function filtersFromUrl(params: Pick<URLSearchParams, 'get'>): ListFilters {
  let accepted: Record<string, string> = {};
  for (const key of KEYS) {
    const value = params.get(key);
    if (!value) continue;
    const next = { ...accepted, [key]: value };
    if (orderListQuerySchema.safeParse(next).success) accepted = next;
  }
  return orderListQuerySchema.parse(accepted);
}

export function urlFromFilters(filters: ListFilters): string {
  const params = new URLSearchParams();
  for (const key of KEYS) {
    const value = filters[key];
    if (value !== undefined && value !== '' && value !== DEFAULTS[key]) {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

export function withFilter(filters: ListFilters, change: Partial<ListFilters>): ListFilters {
  const next = { ...filters, page: 1, ...change };
  // The date just chosen wins: the other follows rather than leaving an impossible range.
  if (next.tripFrom && next.tripTo && next.tripFrom > next.tripTo) {
    if (change.tripFrom) next.tripTo = next.tripFrom;
    else next.tripFrom = next.tripTo;
  }
  return next;
}

/** Everything but the paging: an export is of all the matches. */
export function exportQueryOf({ q, tab, tripFrom, tripTo, productId, source, sort }: ListFilters) {
  return { q, tab, tripFrom, tripTo, productId, source, sort };
}
