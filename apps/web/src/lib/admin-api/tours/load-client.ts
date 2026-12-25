/** Gives the tours screens the client their registry source calls for. */
import type { ModuleSource } from '../registry.ts';
import type { ToursClient } from './client.ts';

let mockClient: Promise<ToursClient> | null = null;
let httpClient: Promise<ToursClient> | null = null;

export function loadToursClient(source: ModuleSource): Promise<ToursClient> | null {
  // The variable is written out so that a build without the flag drops the sample data.
  if (process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock' && source === 'mock') {
    mockClient ??= import('./mock-options.ts').then((mock) => mock.createMockToursClient());
    return mockClient;
  }
  if (source === 'live') {
    httpClient ??= import('./http.ts').then((http) => http.createHttpToursClient());
    return httpClient;
  }
  // `legacy` and `unavailable` never need one.
  return null;
}
