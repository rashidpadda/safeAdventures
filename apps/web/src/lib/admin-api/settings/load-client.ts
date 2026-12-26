/** Gives the settings screen the client its registry source calls for. */
import type { ModuleSource } from '../registry.ts';
import type { SettingsClient } from './client.ts';

let mockClient: Promise<SettingsClient> | null = null;

export function loadSettingsClient(source: ModuleSource): Promise<SettingsClient> | null {
  // The variable is written out so that a build without the flag drops the sample data.
  if (process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock' && source === 'mock') {
    mockClient ??= import('./mock.ts').then((mock) => mock.createMockSettingsClient());
    return mockClient;
  }
  if (source === 'live') {
    return import('./http.ts').then((http) => http.createHttpSettingsClient());
  }
  // `legacy` and `unavailable` never need one.
  return null;
}
