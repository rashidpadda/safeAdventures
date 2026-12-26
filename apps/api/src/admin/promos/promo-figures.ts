/** What each code brought in, from the orders and payments of a period. Pure. */
import { PAYMENT_STATUSES, paidMinorOf, type PromoStats } from '@safeadventures/shared';
import { storedValue } from '../platform/stored-value';
import type { StatsOrder, StatsPayment } from './promo-stats.repository';

/** Bookings that went through. A cancelled one may hold money, but it redeemed nothing. */
const BOOKINGS = ['paid', 'confirmed', 'partially_refunded'];
/** Orders that may hold money of ours. */
export const EARNING = [...BOOKINGS, 'cancelled', 'refunded'];

type CodeFigures = PromoStats['codes'][number];

function keptMinor(order: StatsOrder, payments: StatsPayment[]): number {
  const taken = payments.map(({ status, amountMinor }) => ({
    status: storedValue(PAYMENT_STATUSES, status, 'payment status'),
    amountMinor,
  }));
  return Math.max(0, paidMinorOf(taken) - (order.refundedMinor ?? 0));
}

const sumOf = (codes: CodeFigures[], field: 'redemptions' | 'discountMinor' | 'revenueMinor') =>
  codes.reduce((sum, entry) => sum + entry[field], 0);

export function promoFigures(orders: StatsOrder[], payments: StatsPayment[]): PromoStats {
  const paymentsOf = new Map<string, StatsPayment[]>();
  for (const payment of payments) {
    paymentsOf.set(payment.orderId, [...(paymentsOf.get(payment.orderId) ?? []), payment]);
  }
  const byCode = new Map<string, CodeFigures>();
  for (const order of orders) {
    const code = order.promoCode;
    if (!code) continue;
    const entry = byCode.get(code) ?? { code, redemptions: 0, discountMinor: 0, revenueMinor: 0 };
    if (BOOKINGS.includes(order.status)) {
      entry.redemptions += 1;
      entry.discountMinor += order.totals.discountMinor;
    }
    entry.revenueMinor += keptMinor(order, paymentsOf.get(String(order._id)) ?? []);
    byCode.set(code, entry);
  }
  const codes = [...byCode.values()]
    .filter((entry) => entry.redemptions > 0 || entry.revenueMinor > 0)
    .sort((a, b) => b.revenueMinor - a.revenueMinor);
  return {
    codes,
    totals: {
      bookings: orders.filter((order) => BOOKINGS.includes(order.status)).length,
      bookingsWithCode: sumOf(codes, 'redemptions'),
      discountMinor: sumOf(codes, 'discountMinor'),
      revenueMinor: sumOf(codes, 'revenueMinor'),
    },
  };
}
