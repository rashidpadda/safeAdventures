/** Which tabs of the bookings screen an order belongs to. Used by the mock and, from P3, the API. */
import type { OrderTab } from './order-list';
import type { OrderStatus } from './orders';

/** The calendar day in Gulf time (UTC+4, no daylight saving). */
export function gulfDate(now: Date): string {
  return new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export interface TabFacts {
  status: OrderStatus;
  pickup: string;
  /** Trip dates of the order's items, YYYY-MM-DD. */
  dates: readonly string[];
}

/** `partially_refunded` is listed with the cancelled ones: money went back. */
export function orderTabsOf({ status, pickup, dates }: TabFacts, today: string): OrderTab[] {
  switch (status) {
    case 'pending_payment':
      return ['all', 'pending'];
    case 'cancelled':
    case 'refunded':
    case 'partially_refunded':
      return ['all', 'cancelled'];
    case 'failed':
      return ['all'];
    case 'paid':
    case 'confirmed': {
      if (!dates.some((date) => date >= today)) return ['all', 'completed'];
      return pickup.trim() ? ['all', 'upcoming'] : ['all', 'upcoming', 'needs_pickup'];
    }
    default: {
      const never: never = status;
      return never;
    }
  }
}
