/** Gives the calendar the client its registry source calls for. */
import type { ModuleSource } from '../registry.ts';
import type { CalendarClient } from './client.ts';

let mockClient: Promise<CalendarClient> | null = null;

export function loadCalendarClient(source: ModuleSource): Promise<CalendarClient> | null {
  // The variable is written out so that a build without the flag drops the sample data.
  if (process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock' && source === 'mock') {
    mockClient ??= import('./mock.ts').then((mock) => mock.createMockCalendarClient());
    return mockClient;
  }
  if (source === 'live') {
    return import('./http.ts').then((http) => http.createHttpCalendarClient());
  }
  // `legacy` and `unavailable` never need one.
  return null;
}
