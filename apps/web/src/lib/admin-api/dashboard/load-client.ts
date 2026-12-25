/** Gives the dashboard screens the client their registry source calls for. */
import type { Permission } from '@safeadventures/shared';
import type { ModuleSource } from '../registry.ts';
import type { DashboardClient } from './client.ts';

/** `permissions` is only for the mock, which answers as the API would for this person. */
export function loadDashboardClient(
  source: ModuleSource,
  permissions: readonly Permission[],
): Promise<DashboardClient> | null {
  // The variable is written out so that a build without the flag drops the sample data.
  if (process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock' && source === 'mock') {
    return import('./mock.ts').then((mock) => mock.createMockDashboardClient({ permissions }));
  }
  if (source === 'live') {
    return import('./http.ts').then((http) => http.createHttpDashboardClient());
  }
  // `legacy` and `unavailable` never need one.
  return null;
}
