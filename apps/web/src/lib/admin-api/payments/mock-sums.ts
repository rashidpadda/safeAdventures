/** The money sums of the sample payments. Pure. */
import {
  paidMinorOf,
  type PaymentList,
  type PaymentRow,
  type RefundResponse,
} from '@safeadventures/shared';

const sum = (rows: readonly PaymentRow[]) =>
  rows.reduce((total, row) => total + row.amountMinor, 0);

const refundsOf = (rows: readonly PaymentRow[]) => rows.filter((row) => row.type === 'refund');

export function totalsOf(rows: readonly PaymentRow[]): PaymentList['totals'] {
  const payments = rows.filter((row) => row.type === 'payment');
  return {
    collectedMinor: paidMinorOf(payments),
    refundedMinor: sum(refundsOf(rows)),
    dueMinor: sum(payments.filter((row) => row.status === 'due')),
  };
}

/** What is left to give back on a booking. */
export function refundableOf(rows: readonly PaymentRow[], orderId: string): number {
  const own = rows.filter((row) => row.orderId === orderId);
  return paidMinorOf(own.filter((row) => row.type === 'payment')) - sum(refundsOf(own));
}

/** The row with what is left to give back on its booking. */
export function withRefundable(rows: readonly PaymentRow[], row: PaymentRow): PaymentRow {
  const isTaken = row.type === 'payment' && paidMinorOf([row]) > 0;
  return { ...row, refundableMinor: isTaken ? refundableOf(rows, row.orderId) : 0 };
}

export function withRefund(
  rows: readonly PaymentRow[],
  orderId: string,
  amountMinor: number,
  now: Date,
): { rows: PaymentRow[]; answer: RefundResponse } {
  const own = rows.filter((row) => row.orderId === orderId);
  const paid = own.find((row) => row.type === 'payment' && paidMinorOf([row]) > 0);
  if (!paid) throw new Error('A refund was asked for a booking with no captured payment.');
  const refundedMinor = sum(refundsOf(own)) + amountMinor;
  const paymentState =
    refundedMinor < paidMinorOf(own.filter((row) => row.type === 'payment'))
      ? ('partially_refunded' as const)
      : ('refunded' as const);
  const refund: PaymentRow = {
    ...paid,
    id: `f${refundedMinor.toString(16)}${paid.id.slice(-8)}`.padStart(24, '0'),
    createdAt: now.toISOString(),
    type: 'refund',
    amountMinor,
    status: 'refunded',
  };
  const marked = rows.map((row) => (row.id === paid.id ? { ...row, status: paymentState } : row));
  return { rows: [refund, ...marked], answer: { refundedMinor, paymentState } };
}
