import { Injectable } from '@nestjs/common';
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  tourFiguresOf,
  type TourOrder,
  type TourReport,
  type TourReportQuery,
} from '@safeadventures/shared';
import { DomainError } from '../platform/domain-error';
import { storedValue } from '../platform/stored-value';
import {
  TourReportRepository,
  type StoredTourOrder,
  type TourSeats,
} from './tour-report.repository';

/** Above this the range is refused: a silently short report would be read as complete. */
const MAX_ORDERS = 10_000;

function toTourOrder(
  order: StoredTourOrder,
  payments: { status: string; amountMinor: number }[],
): TourOrder {
  return {
    status: storedValue(ORDER_STATUSES, order.status, 'order status'),
    refundedMinor: order.refundedMinor ?? 0,
    items: order.items.map((item) => ({ ...item, title: item.title.en })),
    payments: payments.map(({ status, amountMinor }) => ({
      status: storedValue(PAYMENT_STATUSES, status, 'payment status'),
      amountMinor,
    })),
  };
}

function totalsByTour(rows: TourSeats[], field: 'capacity' | 'booked') {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.productId, (totals.get(row.productId) ?? 0) + row[field]);
  return totals;
}

@Injectable()
export class TourReportService {
  constructor(private readonly repository: TourReportRepository) {}

  async report(range: TourReportQuery): Promise<TourReport> {
    const orders = await this.repository.orderRows(range, MAX_ORDERS + 1);
    if (orders.length > MAX_ORDERS) throw new DomainError(422, 'RANGE_TOO_LARGE');
    const [payments, seats] = await Promise.all([
      this.repository.paymentRows(orders.map((order) => String(order._id))),
      this.repository.seats(range),
    ]);
    const paymentsOf = new Map<string, typeof payments>();
    for (const payment of payments) {
      paymentsOf.set(payment.orderId, [...(paymentsOf.get(payment.orderId) ?? []), payment]);
    }
    const capacity = totalsByTour(seats, 'capacity');
    const booked = totalsByTour(seats, 'booked');
    return tourFiguresOf(
      orders.map((order) => toTourOrder(order, paymentsOf.get(String(order._id)) ?? [])),
      range,
      (productId) => capacity.get(productId) ?? null,
      (productId) => booked.get(productId) ?? 0,
    );
  }
}
