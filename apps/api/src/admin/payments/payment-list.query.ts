/** What a payments list query means in the database. Pure. */
import type { PaymentExportQuery } from '@safeadventures/shared';

export type Filter = Record<string, unknown>;

const DAY_MS = 24 * 60 * 60_000;
const gulfStart = (date: string) => new Date(`${date}T00:00:00+04:00`);

function during(from?: string, to?: string) {
  if (!from && !to) return null;
  return {
    ...(from && { $gte: gulfStart(from) }),
    ...(to && { $lt: new Date(gulfStart(to).getTime() + DAY_MS) }),
  };
}

export interface MoneyFilters {
  /** Null when no payment can match. */
  payments: Filter | null;
  /** Null when no refund can match. */
  refunds: Filter | null;
}

/**
 * Money is dated by its arrival; by the checkout's start only where that was never written. Only
 * refunds that went out are listed, and they count as `refunded`. `orderIds` narrows both.
 */
export function moneyFilters(query: PaymentExportQuery, orderIds?: string[]): MoneyFilters {
  const { type, status, from, to } = query;
  const day = during(from, to);
  const own = orderIds && { orderId: { $in: orderIds } };
  const payments: Filter = {
    ...own,
    ...(status && { status }),
    ...(day && { $or: [{ paidAt: day }, { paidAt: null, createdAt: day }] }),
  };
  const refunds: Filter = { ...own, status: 'succeeded', ...(day && { createdAt: day }) };
  return {
    payments: type === 'refund' ? null : payments,
    refunds: type === 'payment' || (status && status !== 'refunded') ? null : refunds,
  };
}
