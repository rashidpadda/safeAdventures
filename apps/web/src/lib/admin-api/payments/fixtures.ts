/** Payment rows of the sample bookings, so each row opens a booking that exists. */
import { gulfDate, type OrderDetail, type PaymentRow } from '@safeadventures/shared';
import { createOrderFixtures } from '../orders/fixtures.ts';

const rowsOf = (order: OrderDetail): PaymentRow[] => {
  const common = {
    orderId: order.id,
    reference: order.reference,
    guestName: order.contact.name,
    currency: order.currency,
  };
  // Worked out when the rows are listed, as it changes with every refund.
  const payments = order.payments.map((payment) => ({
    ...common,
    ...payment,
    type: 'payment' as const,
    refundableMinor: 0,
    pendingRefundMinor: 0,
    refundedMinor: 0,
  }));
  const [first] = order.payments;
  if (!first || order.refundedMinor === 0) return payments;
  const refund = {
    ...common,
    ...first,
    id: `f${first.id.slice(1)}`,
    type: 'refund' as const,
    amountMinor: order.refundedMinor,
    status: 'refunded' as const,
    refundableMinor: 0,
    pendingRefundMinor: 0,
    refundedMinor: 0,
  };
  return [...payments, refund];
};

/** Newest first. */
export const createPaymentRows = (now = new Date()): PaymentRow[] =>
  createOrderFixtures(now)
    .flatMap(rowsOf)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const dayOfRow = (row: PaymentRow) => gulfDate(new Date(row.createdAt));
