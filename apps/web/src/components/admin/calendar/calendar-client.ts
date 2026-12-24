import type { CalendarClient } from '@/lib/admin-api/calendar/client';
import { loadCalendarClient } from '@/lib/admin-api/calendar/load-client';
import { moduleSource } from '@/lib/admin-api/registry';

/** The client behind the calendar. It only renders when the registry gives it one. */
export function calendarClient(): Promise<CalendarClient> {
  const client = loadCalendarClient(moduleSource('calendar'));
  if (!client) throw new Error('The calendar was opened without a data client.');
  return client;
}
