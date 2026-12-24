/** Filtering, sorting and paging of the sample orders, as the list endpoint will do it. */
import {
  gulfDate,
  orderTabsOf,
  type OrderDetail,
  type OrderList,
  type OrderListItem,
  type OrderListQuery,
  type OrderTab,
} from '@safeadventures/shared';

export function toListItem(order: OrderDetail): OrderListItem {
  const pax = { adult: 0, child: 0, infant: 0 };
  for (const item of order.items) {
    pax.adult += item.pax.adult;
    pax.child += item.pax.child;
    pax.infant += item.pax.infant;
  }
  return {
    id: order.id,
    reference: order.reference,
    bookedAt: order.bookedAt,
    guestName: order.contact.name,
    pax,
    items: order.items.map(({ title, variant, date, slot }) => ({ title, variant, date, slot })),
    pickup: order.pickup,
    source: order.source,
    currency: order.currency,
    totalMinor: order.totals.totalMinor,
    paymentMode: order.paymentMode,
    paymentState: order.paymentState,
    status: order.status,
  };
}

const firstTrip = (order: OrderDetail) => order.items.map((item) => item.date).sort()[0] ?? '';

const SORT_KEYS: Record<string, (order: OrderDetail) => string | number> = {
  bookedAt: (order) => order.bookedAt,
  tripDate: firstTrip,
  total: (order) => order.totals.totalMinor,
};

/** Every filter except the tab: the tab counts are taken over this. */
function matches(order: OrderDetail, query: OrderListQuery): boolean {
  const { q, tripFrom, tripTo, productId, source } = query;
  const text = [order.reference, order.contact.name, order.contact.phone].join('\n').toLowerCase();
  return (
    (!q || text.includes(q.toLowerCase())) &&
    (!source || order.source === source) &&
    (!productId || order.items.some((item) => item.productId === productId)) &&
    ((!tripFrom && !tripTo) ||
      order.items.some(
        (item) => (!tripFrom || item.date >= tripFrom) && (!tripTo || item.date <= tripTo),
      ))
  );
}

function sorted(orders: OrderDetail[], sort: string): OrderDetail[] {
  const direction = sort.startsWith('-') ? -1 : 1;
  const key = SORT_KEYS[sort.replace('-', '')] ?? firstTrip;
  return [...orders].sort((left, right) => {
    const a = key(left);
    const b = key(right);
    return a === b ? 0 : a < b ? -direction : direction;
  });
}

export function queryOrders(
  orders: readonly OrderDetail[],
  query: OrderListQuery,
  now: Date,
): OrderList {
  const today = gulfDate(now);
  const matched = orders
    .filter((order) => matches(order, query))
    .map((order) => ({
      order,
      tabs: orderTabsOf(
        {
          status: order.status,
          pickup: order.pickup,
          dates: order.items.map((item) => item.date),
        },
        today,
      ),
    }));
  const inTab = matched.filter((row) => row.tabs.includes(query.tab)).map((row) => row.order);
  const start = (query.page - 1) * query.pageSize;
  const count = (tab: OrderTab) => matched.filter((row) => row.tabs.includes(tab)).length;
  return {
    items: sorted(inTab, query.sort)
      .slice(start, start + query.pageSize)
      .map(toListItem),
    total: inTab.length,
    page: query.page,
    pageSize: query.pageSize,
    counts: {
      all: count('all'),
      upcoming: count('upcoming'),
      pending: count('pending'),
      needs_pickup: count('needs_pickup'),
      completed: count('completed'),
      cancelled: count('cancelled'),
    },
  };
}
