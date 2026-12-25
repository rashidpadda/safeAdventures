/** Turns a day's records into the contract, counted by the shared rules the sample data uses. */
import {
  attentionOf,
  dayFiguresOf,
  ORDER_SOURCES,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type Dashboard,
  type DayOrder,
} from '@safeadventures/shared';
import { storedValue } from '../platform/stored-value';
import type { DayData, StoredDayOrder, StoredDayPayment } from './dashboard.repository';

const ATTENTION_WORDS = {
  payment_failed: 'The card payment did not go through',
  no_pickup: 'No pickup hotel yet',
} as const;

function toDayOrder(order: StoredDayOrder, payments: StoredDayPayment[]): DayOrder {
  return {
    id: String(order._id),
    reference: order.reference,
    bookedAt: order.createdAt.toISOString(),
    status: storedValue(ORDER_STATUSES, order.status, 'order status'),
    pickup: order.pickup ?? '',
    items: order.items.map(({ productId, title, variantName, date, slot, pax }) => ({
      productId,
      title: title.en,
      variant: variantName.en,
      date,
      slot,
      pax,
    })),
    payments: payments.map((payment) => ({
      status: storedValue(PAYMENT_STATUSES, payment.status, 'payment status'),
      amountMinor: payment.amountMinor,
      // The shared rules date money by this field: when it arrived.
      createdAt: (payment.paidAt ?? payment.createdAt).toISOString(),
    })),
  };
}

/** Seats of the variants a departure stands for, at its time. */
function seatsOf(departure: { time: string; productId: string; variant: string }, data: DayData) {
  const variantIds = new Set(
    data.orders
      .flatMap((order) => order.items)
      .filter(
        (item) =>
          item.productId === departure.productId && item.variantName.en === departure.variant,
      )
      .map((item) => item.variantId),
  );
  const rows = data.seats.filter(
    (row) => row.slot === departure.time && variantIds.has(row.variantId),
  );
  return {
    booked: rows.reduce((sum, row) => sum + row.booked, 0),
    capacity: rows.reduce((sum, row) => sum + row.capacity, 0),
  };
}

function attentionEntries(data: DayData, date: string): Dashboard['attention'] {
  const orders = data.attention.map((order) => toDayOrder(order, []));
  return [
    ...attentionOf(orders, date).map((entry) => ({ ...entry, text: ATTENTION_WORDS[entry.type] })),
    ...data.applicants.map((name) => ({
      type: 'partner_application' as const,
      text: `${name} applied to be a partner`,
    })),
  ];
}

/** New bookings, counted the same way, for each place they can come from. */
function bySourceOf(data: DayData, orders: DayOrder[], date: string): Dashboard['bySource'] {
  return ORDER_SOURCES.map((source) => {
    const ids = new Set(
      data.orders.filter((order) => order.source === source).map((order) => String(order._id)),
    );
    const own = orders.filter((order) => ids.has(order.id));
    return { source, bookings: dayFiguresOf(own, [], date).newBookings };
  });
}

export function toDashboard(date: string, data: DayData): Required<Dashboard> {
  const byOrder = new Map<string, StoredDayPayment[]>();
  for (const payment of data.payments) {
    byOrder.set(payment.orderId, [...(byOrder.get(payment.orderId) ?? []), payment]);
  }
  const orders = data.orders.map((order) =>
    toDayOrder(order, byOrder.get(String(order._id)) ?? []),
  );
  const refunds = data.refunds.map((refund) => ({
    amountMinor: refund.amountMinor,
    createdAt: refund.createdAt.toISOString(),
  }));
  const { departures, ...figures } = dayFiguresOf(orders, refunds, date);
  return {
    date,
    currency: 'AED',
    ...figures,
    bySource: bySourceOf(data, orders, date),
    departures: departures.map((row) => ({ ...row, ...seatsOf(row, data) })),
    attention: attentionEntries(data, date),
  };
}
