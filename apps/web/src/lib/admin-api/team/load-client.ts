/** Gives the team screen the client its registry source calls for. */
import type { ModuleSource } from '../registry.ts';
import type { TeamClient } from './client.ts';

let mockClient: Promise<TeamClient> | null = null;

export function loadTeamClient(source: ModuleSource): Promise<TeamClient> | null {
  // The variable is written out so that a build without the flag drops the sample data.
  if (process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock' && source === 'mock') {
    mockClient ??= import('./mock.ts').then((mock) => mock.createMockTeamClient());
    return mockClient;
  }
  if (source === 'live') {
    return import('./http.ts').then((http) => http.createHttpTeamClient());
  }
  // `legacy` and `unavailable` never need one.
  return null;
}
