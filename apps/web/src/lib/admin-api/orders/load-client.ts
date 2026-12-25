/**
 * Gives a screen the bookings client its registry source calls for. Screens call this with
 * `moduleSource('bookings')` and use the `OrdersClient` interface, nothing else.
 */
import type { ModuleSource } from '../registry.ts';
import type { OrdersClient } from './client.ts';

let mockClient: Promise<OrdersClient> | null = null;
let httpClient: Promise<OrdersClient> | null = null;

export function loadOrdersClient(source: ModuleSource): Promise<OrdersClient> | null {
  // The variable is written out so that a build without the flag drops the sample data.
  if (process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock' && source === 'mock') {
    mockClient ??= import('./mock.ts').then((mock) => mock.createMockOrdersClient());
    return mockClient;
  }
  if (source === 'live') {
    httpClient ??= import('./http.ts').then((http) => http.createHttpOrdersClient());
    return httpClient;
  }
  // `legacy` and `unavailable` never need one.
  return null;
}
