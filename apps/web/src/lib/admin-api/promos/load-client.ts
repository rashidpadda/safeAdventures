/** Gives the promo screens the client its registry source calls for. */
import type { ModuleSource } from '../registry.ts';
import type { PromosClient } from './client.ts';

let mockClient: Promise<PromosClient> | null = null;

export function loadPromosClient(source: ModuleSource): Promise<PromosClient> | null {
  // The variable is written out so that a build without the flag drops the sample data.
  if (process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock' && source === 'mock') {
    mockClient ??= import('./mock.ts').then((mock) => mock.createMockPromosClient());
    return mockClient;
  }
  if (source === 'live') {
    return import('./http.ts').then((http) => http.createHttpPromosClient());
  }
  // `unavailable` never needs one.
  return null;
}
