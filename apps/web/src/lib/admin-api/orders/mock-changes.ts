/** What a change does to a sample order. Each function returns a new order. */
import {
  cancelActionFor,
  type CancelOrderRequest,
  type CancelOrderResponse,
  type OrderDetail,
  type PickupRequest,
} from '@safeadventures/shared';

const MOCK_STAFF = 'Sample staff';

function recorded(order: OrderDetail, action: string, now: Date): OrderDetail['history'] {
  return [{ createdAt: now.toISOString(), actorName: MOCK_STAFF, action }, ...order.history];
}

const paidMinor = (order: OrderDetail) =>
  order.payments
    .filter((payment) => payment.status === 'paid' || payment.status === 'partially_refunded')
    .reduce((sum, payment) => sum + payment.amountMinor, 0);

function paymentStateAfter(order: OrderDetail, refundMinor: number) {
  if (refundMinor === 0) return paidMinor(order) > 0 ? order.paymentState : 'cancelled';
  return order.refundedMinor + refundMinor < paidMinor(order) ? 'partially_refunded' : 'refunded';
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
  if (refundMinor > paidMinor(order) - order.refundedMinor) return null;
  const status = refundMinor > 0 ? 'refunded' : 'cancelled';
  const paymentState = paymentStateAfter(order, refundMinor);
  return {
    answer: { status, refundMinor },
    order: {
      ...order,
      status,
      paymentState,
      cancelReason: reason,
      refundedMinor: order.refundedMinor + refundMinor,
      payments: order.payments.map((payment) =>
        paymentState ? { ...payment, status: paymentState } : payment,
      ),
      vouchers: [],
      history: recorded(order, 'order.cancel', now),
    },
  };
}

export function withPickup(order: OrderDetail, change: PickupRequest, now: Date): OrderDetail {
  return { ...order, ...change, history: recorded(order, 'order.pickup', now) };
}

export function withNote(order: OrderDetail, text: string, now: Date): OrderDetail {
  return {
    ...order,
    notes: [...order.notes, { createdAt: now.toISOString(), text, author: MOCK_STAFF }],
    history: recorded(order, 'order.note', now),
  };
}
