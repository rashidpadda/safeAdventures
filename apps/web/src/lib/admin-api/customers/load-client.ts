/** Gives the customers screens the client its registry source calls for. */
import type { ModuleSource } from '../registry.ts';
import type { CustomersClient } from './client.ts';

let mockClient: Promise<CustomersClient> | null = null;

export function loadCustomersClient(source: ModuleSource): Promise<CustomersClient> | null {
  // The variable is written out so that a build without the flag drops the sample data.
  if (process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock' && source === 'mock') {
    mockClient ??= import('./mock.ts').then((mock) => mock.createMockCustomersClient());
    return mockClient;
  }
  if (source === 'live') {
    return import('./http.ts').then((http) => http.createHttpCustomersClient());
  }
  // `unavailable` never needs one.
  return null;
}
