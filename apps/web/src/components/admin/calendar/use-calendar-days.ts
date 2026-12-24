'use client';

import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { succeeded } from '@/lib/admin-api/client-result';
import { calendarClient } from './calendar-client';
import { monthsNeeded, type CalendarView } from './calendar-view';

/** The days a view needs, by date: the month of the selected day, or both months of its week. */
export function useCalendarDays(tourId: string, selected: string, view: CalendarView) {
  const months = monthsNeeded(selected, view);
  return useClientQuery(`calendar|${tourId}|${months.join()}`, async () => {
    const client = await calendarClient();
    const answers = await Promise.all(
      months.map((month) => client.month({ productId: tourId, month })),
    );
    const days = [];
    for (const answer of answers) {
      if (!answer.ok) return answer;
      days.push(...answer.data);
    }
    return succeeded(new Map(days.map((day) => [day.date, day])));
  });
}
