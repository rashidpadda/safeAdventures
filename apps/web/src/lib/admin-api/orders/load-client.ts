/**
 * Gives a screen the bookings client its registry source calls for. Screens call this with
 * `moduleSource('bookings')` and use the `OrdersClient` interface, nothing else.
 */
import type { ModuleSource } from '../registry.ts';
import type { OrdersClient } from './client.ts';

let mockClient: Promise<OrdersClient> | null = null;

export function loadOrdersClient(source: ModuleSource): Promise<OrdersClient> | null {
  // The variable is written out so that a build without the flag drops the sample data.
  if (process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock' && source === 'mock') {
    mockClient ??= import('./mock.ts').then((mock) => mock.createMockOrdersClient());
    return mockClient;
  }
  // `live` gets the HTTP client with task P5; `legacy` and `unavailable` never need one.
  return null;
}
