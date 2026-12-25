/** The per-tour report's counting. Used by the mock and, from task P6, by the API. */
import { paidMinorOf, partyOf, type OrderStatus, type PAYMENT_STATUSES } from './orders';
import type { TourReport, TourRow } from './reports';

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
  refundedMinor: number;
}

/** Seats on offer for a tour in the range; null when none are recorded. */
export type CapacityOf = (productId: string) => number | null;

/** Seats taken, in the unit capacity is counted in: a vehicle is one, however many ride it. */
export type BookedOf = (productId: string) => number;

/** An attempt that never completed holds no money of ours, whatever its payments say. */
const EARNING: readonly OrderStatus[] = [
  'paid',
  'confirmed',
  'cancelled',
  'refunded',
  'partially_refunded',
];
const isTravelling = (status: OrderStatus) => status === 'paid' || status === 'confirmed';

/**
 * Each trip with its part of the money kept from the booking (paid less refunded), in proportion to
 * its line total. The fils that do not divide go to the first line, so the parts add up exactly.
 */
function withKept(order: TourOrder) {
  const keptMinor = Math.max(0, paidMinorOf(order.payments) - order.refundedMinor);
  const totalMinor = order.items.reduce((sum, item) => sum + item.lineTotalMinor, 0);
  const parts = order.items.map((item) =>
    totalMinor === 0 ? 0 : Math.floor((keptMinor * item.lineTotalMinor) / totalMinor),
  );
  const remainder = totalMinor === 0 ? 0 : keptMinor - parts.reduce((sum, part) => sum + part, 0);
  return order.items.map((item, index) => ({
    ...item,
    keptMinor: (parts[index] ?? 0) + (index === 0 ? remainder : 0),
  }));
}

const guestsOf = (items: TourOrder['items']) => {
  const party = partyOf(items);
  return party.adult + party.child + party.infant;
};

type Counted = Omit<TourRow, 'fillRate'>;

const rateOf = (booked: number, capacity: number) =>
  capacity > 0 ? Math.min(1, booked / capacity) : null;

/**
 * Bookings, guests and fill rate count bookings that travel. Revenue also counts money kept on a
 * cancelled one. The totals count each booking and its party once, however many tours it has.
 */
export function tourFiguresOf(
  orders: readonly TourOrder[],
  range: { from: string; to: string },
  capacityOf: CapacityOf,
  /** Without it each guest is taken to fill one seat, as in the sample data. */
  bookedOf?: BookedOf,
): TourReport {
  const rows = new Map<string, Counted>();
  const totals = { bookings: 0, guests: 0 };
  for (const order of orders.filter((candidate) => EARNING.includes(candidate.status))) {
    const trips = withKept(order).filter(
      (item) => item.date >= range.from && item.date <= range.to,
    );
    const travels = isTravelling(order.status);
    if (travels && trips.length > 0) {
      totals.bookings += 1;
      totals.guests += guestsOf(trips);
    }
    for (const productId of new Set(trips.map((item) => item.productId))) {
      const own = trips.filter((item) => item.productId === productId);
      const keptMinor = own.reduce((sum, item) => sum + item.keptMinor, 0);
      if (!travels && keptMinor === 0) continue;
      const row = rows.get(productId) ?? {
        productId,
        title: own[0]?.title ?? '',
        bookings: 0,
        guests: 0,
        revenueMinor: 0,
      };
      row.bookings += travels ? 1 : 0;
      row.guests += travels ? guestsOf(own) : 0;
      row.revenueMinor += keptMinor;
      rows.set(productId, row);
    }
  }
  let seats = 0;
  let seated = 0;
  const counted = [...rows.values()]
    .sort((a, b) => b.revenueMinor - a.revenueMinor)
    .map((row) => {
      const capacity = capacityOf(row.productId) ?? 0;
      const booked = bookedOf?.(row.productId) ?? row.guests;
      seats += capacity;
      seated += capacity > 0 ? booked : 0;
      return { ...row, fillRate: rateOf(booked, capacity) };
    });
  const revenueMinor = counted.reduce((sum, row) => sum + row.revenueMinor, 0);
  return { rows: counted, totals: { ...totals, revenueMinor, fillRate: rateOf(seated, seats) } };
}
