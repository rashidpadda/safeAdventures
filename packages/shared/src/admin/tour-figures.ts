/** The per-tour report's counting. Used by the mock and, from task P6, by the API. */
import { paidMinorOf, partyOf, type OrderStatus, type PAYMENT_STATUSES } from './orders';
import type { TourReport } from './reports';

export interface TourOrder {
  status: OrderStatus;
  items: readonly {
    productId: string;
    title: string;
    date: string;
    slot: string;
    pax: { adult: number; child: number; infant: number };
    lineTotalMinor: number;
  }[];
  payments: readonly { status: (typeof PAYMENT_STATUSES)[number]; amountMinor: number }[];
}

/** Seats on offer for a tour in the range; null when none are recorded. */
export type CapacityOf = (productId: string) => number | null;

/**
 * Money is counted for a tour only when the booking paid: its share is the trip's line total.
 * A cancelled or unpaid booking adds nothing.
 */
export function tourFiguresOf(
  orders: readonly TourOrder[],
  range: { from: string; to: string },
  capacityOf: CapacityOf,
): TourReport {
  const rows = new Map<string, Omit<TourReport[number], 'fillRate'>>();
  for (const order of orders) {
    if (order.status !== 'paid' && order.status !== 'confirmed') continue;
    const trips = order.items.filter((item) => item.date >= range.from && item.date <= range.to);
    const isPaid = paidMinorOf(order.payments) > 0;
    for (const productId of new Set(trips.map((item) => item.productId))) {
      const own = trips.filter((item) => item.productId === productId);
      const row = rows.get(productId) ?? {
        productId,
        title: own[0]?.title ?? '',
        bookings: 0,
        guests: 0,
        revenueMinor: 0,
      };
      const party = partyOf(own);
      row.bookings += 1;
      row.guests += party.adult + party.child + party.infant;
      if (isPaid) row.revenueMinor += own.reduce((sum, item) => sum + item.lineTotalMinor, 0);
      rows.set(productId, row);
    }
  }
  return [...rows.values()]
    .sort((a, b) => b.revenueMinor - a.revenueMinor)
    .map((row) => {
      const capacity = capacityOf(row.productId);
      return { ...row, fillRate: capacity ? Math.min(1, row.guests / capacity) : null };
    });
}
