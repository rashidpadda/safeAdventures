'use client';

import { StatePanel } from '@/components/admin/ui/state-panel';
import { moduleSource } from '@/lib/admin-api/registry';
import { CalendarScreen } from './calendar-screen';

/** `/admin/calendar`: there was no calendar before Phase 2, so without data it says so. */
export function CalendarRoute() {
  const source = moduleSource('calendar');
  return source === 'mock' || source === 'live' ? (
    <CalendarScreen />
  ) : (
    <StatePanel kind="unavailable" />
  );
}
