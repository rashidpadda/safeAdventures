import type { OrderExportQuery, OrderTab } from '@safeadventures/shared';
import { containing, sortBy, startingWith } from '../platform/pagination';

export type Filter = Record<string, unknown>;

const PAID = { $in: ['paid', 'confirmed'] };
const RETURNED = { $in: ['cancelled', 'refunded', 'partially_refunded'] };
/**
 * No character that JavaScript's trim() would keep, as `orderTabsOf` reads it. Written as a string
 * so the byte-order mark reaches MongoDB as itself: its regex engine has no \u escape.
 */
const BLANK = { $not: new RegExp('[^\\s\\p{Z}\uFEFF]', 'u') };

/** The stored form of `orderTabsOf`; a spec holds the two together. */
export function tabFilters(today: string): Record<OrderTab, Filter> {
  const upcoming = { status: PAID, lastTripDate: { $gte: today } };
  return {
    all: {},
    upcoming,
    pending: { status: 'pending_payment' },
    needs_pickup: { ...upcoming, pickup: BLANK },
    completed: { status: PAID, lastTripDate: { $lt: today } },
    cancelled: { status: RETURNED },
  };
}

const SORTABLE = {
  bookedAt: 'createdAt',
  tripDate: 'firstTripDate',
  total: 'totals.totalMinor',
};

function searchFilter(q: string): Filter {
  return {
    $or: [
      { reference: startingWith(q.toUpperCase()) },
      { 'contact.name': containing(q) },
      { 'contact.phone': containing(q) },
    ],
  };
}

/** One trip in the range is enough; an order's other trips may fall outside it. */
function tripFilter(from?: string, to?: string): Filter {
  const date = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
  return { items: { $elemMatch: { date } } };
}

/**
 * What a list query means in the database: `base` is every filter but the tab, which the tab counts
 * share; `filter` adds the tab asked for.
 */
export function orderListFilters(query: OrderExportQuery, today: string) {
  const { q, tripFrom, tripTo, productId, source, tab, sort } = query;
  const parts: Filter[] = [];
  if (q) parts.push(searchFilter(q));
  if (tripFrom || tripTo) parts.push(tripFilter(tripFrom, tripTo));
  if (productId) parts.push({ 'items.productId': productId });
  if (source) parts.push({ source });
  const base: Filter = parts.length > 0 ? { $and: parts } : {};
  const tabbed = tabFilters(today)[tab];
  const filter: Filter = parts.length > 0 ? { $and: [...parts, tabbed] } : tabbed;
  return { base, filter, order: sortBy(sort, SORTABLE, '-bookedAt') };
}
