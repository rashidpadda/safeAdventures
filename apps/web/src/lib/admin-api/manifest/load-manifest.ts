/**
 * A day's guest list, for the dashboard and the calendar alike. Its route is live before the rest
 * of the calendar, so it is loaded on its own.
 */
import { manifestSchema, type Manifest } from '@safeadventures/shared';
import type { ClientResult } from '../client-result.ts';
import { httpRequest } from '../http-request.ts';
import { loadCalendarClient } from '../calendar/load-client.ts';

export async function loadManifest(date: string): Promise<ClientResult<Manifest>> {
  // Written out so that a build without the flag drops the sample data.
  if (process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock') {
    const sample = await loadCalendarClient('mock');
    if (sample) return sample.manifest(date);
  }
  return httpRequest(`/v1/admin/availability/${encodeURIComponent(date)}/manifest`, manifestSchema);
}
