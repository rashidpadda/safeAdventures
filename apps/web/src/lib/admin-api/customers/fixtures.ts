/** The people of the sample bookings. A few orders share one address, as returning guests do. */
import {
  gulfDate,
  paidMinorOf,
  type CustomerDetail,
  type OrderDetail,
} from '@safeadventures/shared';
import { createOrderFixtures } from '../orders/fixtures.ts';

/** Which of the sample orders were made again by the person of the first one. */
const REPEATS = new Set([20, 21]);

const isBooking = ({ status }: OrderDetail) => status !== 'failed' && status !== 'pending_payment';
const isGoingAhead = (order: OrderDetail) =>
  isBooking(order) && order.status !== 'cancelled' && order.status !== 'refunded';

function personOf(orders: OrderDetail[], index: number, today: string): CustomerDetail {
  const [first] = orders;
  if (!first) throw new Error('A customer needs an order.');
  const trips = orders
    .filter(isGoingAhead)
    .flatMap((order) => order.items.map((item) => item.date))
    .sort();
  return {
    // Stands for the keyed hash the API makes; nothing of the address can be read from it.
    id: (index + 1).toString(16).padStart(8, 'c').repeat(8),
    name: first.contact.name,
    email: first.contact.email,
    phone: first.contact.phone,
    bookings: orders.filter(isBooking).length,
    currency: 'AED',
    spendMinor: orders.reduce(
      (sum, order) => sum + Math.max(paidMinorOf(order.payments) - order.refundedMinor, 0),
      0,
    ),
    lastTrip: trips.filter((date) => date < today).at(-1) ?? null,
    nextTrip: trips.find((date) => date >= today) ?? null,
    source: first.source,
    orders: orders.map((order) => ({
      id: order.id,
      reference: order.reference,
      bookedAt: order.bookedAt,
      status: order.status,
      totalMinor: order.totals.totalMinor,
    })),
  };
}

export function createCustomerFixtures(now = new Date()): CustomerDetail[] {
  const orders = createOrderFixtures(now);
  const first = orders[0];
  const byEmail = new Map<string, OrderDetail[]>();
  orders.forEach((order, index) => {
    const own = REPEATS.has(index) && first ? { ...order, contact: first.contact } : order;
    byEmail.set(own.contact.email, [...(byEmail.get(own.contact.email) ?? []), own]);
  });
  const today = gulfDate(now);
  return [...byEmail.values()].map((own, index) => personOf(own, index, today));
}
