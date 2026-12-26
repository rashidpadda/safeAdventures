import {
  BASE_CURRENCY,
  freeCancellationUntil,
  ORDER_SOURCES,
  ORDER_STATUSES,
  paidMinorOf,
  PAYMENT_MODES,
  PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
  type OrderDetail,
} from '@safeadventures/shared';
import { storedValue } from '../platform/stored-value';
import type { StoredOrder, StoredOrderItem, StoredPayment } from './order-detail.repository';

const CANCELLATION_KINDS = ['free_until_hours', 'partial', 'non_refundable'] as const;

export interface OrderDetailParts {
  order: StoredOrder;
  /** Oldest first. */
  payments: StoredPayment[];
  vouchers: { code: string; orderItemId: string }[];
  addons: { _id: unknown; name: { en: string } }[];
  history: {
    rows: { createdAt: Date; actorId: string; action: string }[];
    names: Map<string, string>;
  };
  pendingRefundMinor: number;
  customer: {
    orders: { createdAt: Date; refundedMinor?: number }[];
    payments: { status: string; amountMinor: number }[];
  };
}

const paymentStatus = (stored: string) => storedValue(PAYMENT_STATUSES, stored, 'payment status');

function toItem(item: StoredOrderItem, extras: Map<string, string>): OrderDetail['items'][number] {
  const kind = storedValue(CANCELLATION_KINDS, item.cancellation.kind, 'cancellation kind');
  const until = freeCancellationUntil({ ...item.cancellation, kind }, new Date(item.start));
  return {
    id: item.id,
    productId: item.productId,
    title: item.title.en,
    variant: item.variantName.en,
    date: item.date,
    slot: item.slot,
    pax: item.pax,
    addons: (item.addons ?? []).map(({ id, qty }) => ({
      name: extras.get(id) ?? 'Removed extra',
      quantity: qty,
    })),
    lineTotalMinor: item.lineTotalMinor,
    ...(item.priceLines && { priceLines: item.priceLines }),
    cancellationKind: kind,
    freeCancellationUntil: until?.toISOString() ?? null,
  };
}

/** Bookings, and the money kept from them: what was taken less what went back. */
function toCustomer({ order, customer }: OrderDetailParts): OrderDetail['customer'] {
  const taken = paidMinorOf(
    customer.payments.map((row) => ({ ...row, status: paymentStatus(row.status) })),
  );
  const returned = customer.orders.reduce((sum, row) => sum + (row.refundedMinor ?? 0), 0);
  const booked = customer.orders.map((row) => row.createdAt.getTime());
  return {
    bookings: customer.orders.length,
    spendMinor: Math.max(0, taken - returned),
    firstBookedAt: new Date(
      booked.length > 0 ? Math.min(...booked) : order.createdAt,
    ).toISOString(),
  };
}

export function toOrderDetail(parts: OrderDetailParts): OrderDetail {
  const { order, payments, vouchers, addons, history } = parts;
  const extras = new Map(addons.map((addon) => [String(addon._id), addon.name.en]));
  const latest = payments.at(-1);
  const { subtotalMinor, discountMinor, taxMinor, totalMinor } = order.totals;
  return {
    id: String(order._id),
    reference: order.reference,
    bookedAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    status: storedValue(ORDER_STATUSES, order.status, 'order status'),
    source: storedValue(ORDER_SOURCES, order.source, 'order source'),
    paymentMode: storedValue(PAYMENT_MODES, order.paymentMode ?? 'online', 'payment mode'),
    paymentState: latest ? paymentStatus(latest.status) : null,
    currency: BASE_CURRENCY,
    ...(order.promoCode && { promoCode: order.promoCode }),
    pickup: order.pickup ?? '',
    requests: order.requests ?? '',
    contact: {
      name: order.contact.name,
      email: order.contact.email,
      phone: order.contact.phone,
    },
    travellers: (order.travellers ?? []).map(({ firstName, lastName, lead }) => ({
      firstName,
      lastName,
      isLead: lead,
    })),
    items: order.items.map((item) => toItem(item, extras)),
    totals: { subtotalMinor, discountMinor, taxMinor, totalMinor },
    refundedMinor: order.refundedMinor ?? 0,
    pendingRefundMinor: parts.pendingRefundMinor,
    cancelReason: order.cancelReason ?? null,
    payments: payments.map((payment) => ({
      id: String(payment._id),
      provider: storedValue(PAYMENT_PROVIDERS, payment.provider, 'payment provider'),
      status: paymentStatus(payment.status),
      amountMinor: payment.amountMinor,
      createdAt: payment.createdAt.toISOString(),
    })),
    vouchers: vouchers.map(({ code, orderItemId }) => ({ code, itemId: orderItemId })),
    notes: (order.notes ?? []).map(({ at, text, author }) => ({ createdAt: at, text, author })),
    history: history.rows.map(({ createdAt, actorId, action }) => ({
      createdAt: createdAt.toISOString(),
      actorName: history.names.get(actorId) ?? 'Unknown',
      action,
    })),
    customer: toCustomer(parts),
  };
}
