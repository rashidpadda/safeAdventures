import {
  BASE_CURRENCY,
  ORDER_SOURCES,
  ORDER_STATUSES,
  partyOf,
  PAYMENT_MODES,
  PAYMENT_STATUSES,
  type OrderListItem,
} from '@safeadventures/shared';
import { storedValue } from '../platform/stored-value';
import type { OrderListRow } from './order-list.repository';

export function toOrderListItem(
  row: OrderListRow,
  paymentState: string | undefined,
): OrderListItem {
  return {
    id: String(row._id),
    reference: row.reference,
    bookedAt: row.createdAt.toISOString(),
    guestName: row.contact.name,
    pax: partyOf(row.items),
    items: row.items.map(({ title, variantName, date, slot }) => ({
      title: title.en,
      variant: variantName.en,
      date,
      slot,
    })),
    pickup: row.pickup ?? '',
    source: storedValue(ORDER_SOURCES, row.source, 'order source'),
    currency: BASE_CURRENCY,
    totalMinor: row.totals.totalMinor,
    // Orders from before pay-on-arrival existed were all paid online.
    paymentMode: storedValue(PAYMENT_MODES, row.paymentMode ?? 'online', 'payment mode'),
    paymentState:
      paymentState === undefined
        ? null
        : storedValue(PAYMENT_STATUSES, paymentState, 'payment status'),
    status: storedValue(ORDER_STATUSES, row.status, 'order status'),
  };
}
