import {
  PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
  paidMinorOf,
  refundableMinorOf,
  type PaymentRow,
} from '@safeadventures/shared';
import { storedValue } from '../platform/stored-value';
import type { MoneyRow, OrderOfMoney } from './payment-list.repository';

export interface OrderPayment {
  _id: unknown;
  orderId: string;
  status: string;
  amountMinor: number;
  provider: string;
}

const statusOf = (status: string) => storedValue(PAYMENT_STATUSES, status, 'payment status');

/** Rows with their booking's words, and what can still be refunded on it. */
export function toPaymentRows(
  rows: readonly MoneyRow[],
  {
    orders,
    payments,
    pending,
  }: {
    orders: readonly OrderOfMoney[];
    payments: readonly OrderPayment[];
    pending: ReadonlyMap<string, number>;
  },
): PaymentRow[] {
  const orderOf = new Map(orders.map((order) => [String(order._id), order]));
  const providerOf = new Map(payments.map((entry) => [String(entry._id), entry.provider]));

  const refundable = (row: MoneyRow, refundedMinor: number) => {
    const status = statusOf(row.status);
    const isTaken = row.type === 'payment' && paidMinorOf([{ status, amountMinor: 1 }]) > 0;
    if (!isTaken) return 0;
    const own = payments
      .filter((entry) => entry.orderId === row.orderId)
      .map((entry) => ({ status: statusOf(entry.status), amountMinor: entry.amountMinor }));
    const pendingRefundMinor = pending.get(row.orderId) ?? 0;
    return refundableMinorOf({ payments: own, refundedMinor, pendingRefundMinor });
  };

  return rows.map((row) => {
    const order = orderOf.get(row.orderId);
    return {
      id: String(row._id),
      createdAt: row.when.toISOString(),
      orderId: row.orderId,
      reference: order?.reference ?? row.orderId,
      guestName: order?.contact?.name ?? '',
      provider: storedValue(
        PAYMENT_PROVIDERS,
        row.provider ?? providerOf.get(String(row.paymentId)) ?? '',
        'payment provider',
      ),
      type: row.type,
      currency: 'AED',
      amountMinor: row.amountMinor,
      status: statusOf(row.status),
      refundableMinor: refundable(row, order?.refundedMinor ?? 0),
      refundedMinor: row.type === 'payment' ? (order?.refundedMinor ?? 0) : 0,
      pendingRefundMinor: row.type === 'payment' ? (pending.get(row.orderId) ?? 0) : 0,
    };
  });
}
