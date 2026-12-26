/** Gives the partners screens the client its registry source calls for. */
import type { ModuleSource } from '../registry.ts';
import type { PartnersClient } from './client.ts';

let mockClient: Promise<PartnersClient> | null = null;

export function loadPartnersClient(source: ModuleSource): Promise<PartnersClient> | null {
  // The variable is written out so that a build without the flag drops the sample data.
  if (process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock' && source === 'mock') {
    mockClient ??= import('./mock.ts').then((mock) => mock.createMockPartnersClient());
    return mockClient;
  }
  if (source === 'live') {
    return import('./http.ts').then((http) => http.createHttpPartnersClient());
  }
  // `unavailable` never needs one.
  return null;
}
