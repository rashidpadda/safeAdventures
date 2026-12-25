import {
  gulfDate,
  paidMinorOf,
  type CustomerDetail,
  type CustomerSummary,
  type OrderDetail,
} from '@safeadventures/shared';

const WINDOW_MS = 90 * 24 * 60 * 60 * 1000;
const NOT_BOOKED = new Set(['failed', 'pending_payment']);
const monthOf = (date: Date) => gulfDate(date).slice(0, 7);

/** The figures above the customer list, over these people and their orders. */
export function customerSummaryOf(
  people: readonly CustomerDetail[],
  orders: readonly OrderDetail[],
  now: Date,
): CustomerSummary {
  const booked = people.filter((person) => person.bookings > 0);
  const isNew = (person: CustomerDetail) => {
    const dates = person.orders
      .filter((order) => !NOT_BOOKED.has(order.status))
      .map((order) => order.bookedAt)
      .sort();
    return dates[0] !== undefined && monthOf(new Date(dates[0])) === monthOf(now);
  };
  const theirs = new Set(people.flatMap((person) => person.orders.map((order) => order.id)));
  const collected = orders
    .filter((order) => theirs.has(order.id) && !NOT_BOOKED.has(order.status))
    .filter((order) => now.getTime() - new Date(order.bookedAt).getTime() <= WINDOW_MS)
    .map((order) => paidMinorOf(order.payments) - order.refundedMinor)
    .filter((amount) => amount > 0);
  const returning = booked.filter((person) => person.bookings > 1).length;
  return {
    customers: people.length,
    newThisMonth: booked.filter(isNew).length,
    returningPercent: booked.length ? Math.round((returning * 100) / booked.length) : null,
    averageSpendMinor: collected.length
      ? Math.round(collected.reduce((sum, amount) => sum + amount, 0) / collected.length)
      : null,
  };
}
