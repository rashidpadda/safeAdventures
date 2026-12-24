/** How the dashboard's numbers are counted. Used by the mock and, from task P6, by the API. */
import type { Dashboard } from './dashboard';
import { orderTabsOf, gulfDate } from './order-tabs';
import { paidMinorOf, partyOf, type OrderStatus, type PAYMENT_STATUSES } from './orders';

export interface DayOrder {
  id: string;
  reference: string;
  bookedAt: string;
  status: OrderStatus;
  pickup: string;
  items: readonly {
    productId: string;
    title: string;
    variant: string;
    date: string;
    slot: string;
    pax: { adult: number; child: number; infant: number };
  }[];
  payments: readonly {
    status: (typeof PAYMENT_STATUSES)[number];
    amountMinor: number;
    createdAt: string;
  }[];
}

export interface DayRefund {
  amountMinor: number;
  createdAt: string;
}

export type Departure = Omit<Dashboard['departures'][number], 'booked' | 'capacity'>;

const dayOf = (timestamp: string) => gulfDate(new Date(timestamp));
const isTravelling = (status: OrderStatus) => status === 'paid' || status === 'confirmed';
/** An attempt that never paid is not a booking. */
const isBooking = (status: OrderStatus) => status !== 'pending_payment' && status !== 'failed';

const daysBefore = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** Money taken on a day. Refunds are counted apart, on the day they went back. */
function collectedOn(orders: readonly DayOrder[], date: string): number {
  return orders.reduce(
    (sum, order) =>
      sum + paidMinorOf(order.payments.filter((payment) => dayOf(payment.createdAt) === date)),
    0,
  );
}

function departuresOn(orders: readonly DayOrder[], date: string): Departure[] {
  const rows = new Map<string, Departure>();
  for (const order of orders.filter((candidate) => isTravelling(candidate.status))) {
    for (const item of order.items.filter((candidate) => candidate.date === date)) {
      const { slot: time, productId, title, variant, pax } = item;
      const key = [time, productId, variant].join('|');
      const row = rows.get(key) ?? { time, productId, title, variant, guests: 0 };
      row.guests += pax.adult + pax.child + pax.infant;
      rows.set(key, row);
    }
  }
  return [...rows.values()].sort((a, b) => a.time.localeCompare(b.time));
}

/** The people in the desert that day: each booking's party once, however many trips it has. */
function guestsOn(orders: readonly DayOrder[], date: string): number {
  return orders
    .filter((order) => isTravelling(order.status))
    .reduce((sum, order) => {
      const party = partyOf(order.items.filter((item) => item.date === date));
      return sum + party.adult + party.child + party.infant;
    }, 0);
}

export function dayFiguresOf(
  orders: readonly DayOrder[],
  refunds: readonly DayRefund[],
  date: string,
) {
  const refunded = refunds.filter((refund) => dayOf(refund.createdAt) === date);
  return {
    revenueMinor: collectedOn(orders, date),
    revenueSameDayLastWeekMinor: collectedOn(orders, daysBefore(date, 7)),
    newBookings: orders.filter((order) => dayOf(order.bookedAt) === date && isBooking(order.status))
      .length,
    guestsToday: guestsOn(orders, date),
    departures: departuresOn(orders, date),
    refundsMinor: refunded.reduce((sum, refund) => sum + refund.amountMinor, 0),
    refundsCount: refunded.length,
  };
}

/** Failed payments of the last seven days, then upcoming bookings that lack a pickup. */
export function attentionOf(orders: readonly DayOrder[], today: string) {
  const since = daysBefore(today, 6);
  const failed = orders.filter(
    (order) => order.status === 'failed' && dayOf(order.bookedAt) >= since,
  );
  const noPickup = orders.filter((order) =>
    orderTabsOf(
      { status: order.status, pickup: order.pickup, dates: order.items.map((item) => item.date) },
      today,
    ).includes('needs_pickup'),
  );
  return [
    ...failed.map(({ id, reference }) => ({
      type: 'payment_failed' as const,
      orderId: id,
      reference,
    })),
    ...noPickup.map(({ id, reference }) => ({
      type: 'no_pickup' as const,
      orderId: id,
      reference,
    })),
  ];
}
