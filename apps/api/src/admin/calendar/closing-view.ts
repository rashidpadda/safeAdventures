/** The dates of a closing, and the bookings it touches. Pure. */
import type { CloseDaysResponse } from '@safeadventures/shared';
import type { DateRange } from './calendar.repository';
import type { BookedOrder } from './closing.repository';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Every date of the range, both ends included. */
export function datesBetween({ from, to }: DateRange): string[] {
  const first = Date.parse(`${from}T00:00:00Z`);
  const count = Math.round((Date.parse(`${to}T00:00:00Z`) - first) / DAY_MS) + 1;
  return Array.from({ length: count }, (_, day) =>
    new Date(first + day * DAY_MS).toISOString().slice(0, 10),
  );
}

/** One line for each trip in the range. */
export function affectedBookings(
  orders: BookedOrder[],
  { from, to }: DateRange,
  productIds?: string[],
): CloseDaysResponse['bookings'] {
  return orders
    .flatMap((order) =>
      order.items
        .filter((item) => item.date >= from && item.date <= to)
        .filter((item) => !productIds || productIds.includes(item.productId))
        .map((item) => ({
          orderId: String(order._id),
          reference: order.reference,
          date: item.date,
          guests: item.pax.adult + item.pax.child + item.pax.infant,
        })),
    )
    .sort((left, right) => left.date.localeCompare(right.date));
}
