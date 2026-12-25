import { orderTabsOf, type OrderListItem, type OrderStatus } from '@safeadventures/shared';
import type { StatusTone } from '../ui/status-pill.tsx';
import { bookingsStrings } from './strings.ts';

const TONES: Record<OrderStatus, StatusTone> = {
  pending_payment: 'warning',
  paid: 'info',
  confirmed: 'success',
  failed: 'danger',
  cancelled: 'danger',
  refunded: 'danger',
  partially_refunded: 'warning',
};

type Row = Pick<OrderListItem, 'status' | 'pickup'> & { items: readonly { date: string }[] };

/** The pill of a booking: a past or pickup-less trip says so rather than "Confirmed". */
export function statusViewOf(row: Row, today: string): { tone: StatusTone; label: string } {
  const tabs = orderTabsOf(
    { status: row.status, pickup: row.pickup, dates: row.items.map((item) => item.date) },
    today,
  );
  if (tabs.includes('completed')) {
    return { tone: 'neutral', label: bookingsStrings.statuses.completed };
  }
  if (tabs.includes('needs_pickup')) {
    return { tone: 'warning', label: bookingsStrings.statuses.needs_pickup };
  }
  return { tone: TONES[row.status], label: bookingsStrings.statuses[row.status] };
}

export function paymentLabel(state: OrderListItem['paymentState']): string {
  return bookingsStrings.payments[state ?? 'none'];
}
