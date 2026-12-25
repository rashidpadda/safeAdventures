/** What a change does to a sample order. Each function returns a new order. */
import {
  cancelActionFor,
  paidMinorOf,
  refundableMinorOf,
  type CancelOrderRequest,
  type CancelOrderResponse,
  type OrderDetail,
  type PickupRequest,
} from '@safeadventures/shared';

const MOCK_STAFF = 'Sample staff';

function recorded(order: OrderDetail, action: string, now: Date): OrderDetail['history'] {
  return [{ createdAt: now.toISOString(), actorName: MOCK_STAFF, action }, ...order.history];
}

type Payment = OrderDetail['payments'][number];

/** Payments whose money was taken. */
const isCaptured = (payment: Payment) =>
  payment.status === 'paid' || payment.status === 'partially_refunded';
/** Payments that could still take money. */
const isOpen = (payment: Payment) =>
  payment.status === 'requires_action' || payment.status === 'due';

/**
 * Open payments are cancelled, captured ones show the refund, and failed or cancelled attempts
 * are left as the history they are.
 */
function paymentsAfter(order: OrderDetail, refundMinor: number): Payment[] {
  const refunded =
    order.refundedMinor + refundMinor < paidMinorOf(order.payments)
      ? 'partially_refunded'
      : 'refunded';
  return order.payments.map((payment) => {
    if (isOpen(payment)) return { ...payment, status: 'cancelled' };
    if (refundMinor > 0 && isCaptured(payment)) return { ...payment, status: refunded };
    return payment;
  });
}

/** Null when more would be refunded than was paid. A closed order is returned unchanged. */
export function cancelled(
  order: OrderDetail,
  request: CancelOrderRequest,
  now: Date,
): { order: OrderDetail; answer: CancelOrderResponse } | null {
  if (!cancelActionFor(order.status)) {
    return { order, answer: { status: order.status, refundMinor: 0 } };
  }
  const { refundMinor, reason } = request;
  if (refundMinor > refundableMinorOf(order)) return null;
  const status = refundMinor > 0 ? 'refunded' : 'cancelled';
  const payments = paymentsAfter(order, refundMinor);
  return {
    answer: { status, refundMinor },
    order: {
      ...order,
      status,
      // The list shows the latest attempt.
      paymentState: payments.at(-1)?.status ?? null,
      cancelReason: reason,
      refundedMinor: order.refundedMinor + refundMinor,
      payments,
      vouchers: [],
      history: recorded(order, 'order.cancel', now),
    },
  };
}

export function withPickup(order: OrderDetail, change: PickupRequest, now: Date): OrderDetail {
  const { pickup, requests } = change;
  const history = recorded(order, 'order.pickup', now);
  return { ...order, pickup, requests, updatedAt: now.toISOString(), history };
}

export function withNote(order: OrderDetail, text: string, now: Date): OrderDetail {
  return {
    ...order,
    notes: [...order.notes, { createdAt: now.toISOString(), text, author: MOCK_STAFF }],
    history: recorded(order, 'order.note', now),
  };
}
