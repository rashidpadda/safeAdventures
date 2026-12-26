/** Gives the payments screen the client its registry source calls for. */
import type { ModuleSource } from '../registry.ts';
import type { PaymentsClient } from './client.ts';

let mockClient: Promise<PaymentsClient> | null = null;

export function loadPaymentsClient(source: ModuleSource): Promise<PaymentsClient> | null {
  // The variable is written out so that a build without the flag drops the sample data.
  if (process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock' && source === 'mock') {
    mockClient ??= import('./mock.ts').then((mock) => mock.createMockPaymentsClient());
    return mockClient;
  }
  if (source === 'live') {
    return import('./http.ts').then((http) => http.createHttpPaymentsClient());
  }
  // `unavailable` never needs one.
  return null;
}
