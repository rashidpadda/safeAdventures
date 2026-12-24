import { loadOrdersClient } from '@/lib/admin-api/orders/load-client';
import type { OrdersClient } from '@/lib/admin-api/orders/client';
import { moduleSource } from '@/lib/admin-api/registry';

/** The client behind the bookings screens. They only render when the registry gives them one. */
export function bookingsClient(): Promise<OrdersClient> {
  const client = loadOrdersClient(moduleSource('bookings'));
  if (!client) throw new Error('The bookings screens were opened without a data client.');
  return client;
}
