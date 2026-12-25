import { cn } from '@/lib/cn';
import { weekDates } from './calendar-view';
import { summaryOf } from './day-summary';
import { LEVEL_STYLES } from './day-cell';
import { dayAndMonth, weekday } from './date-words';
import type { DaysProps } from './month-grid';
import { calendarStrings as words } from './strings';

/** The seven days around the selected one, each with its departures. */
export function WeekList({ days, selected, onSelect }: DaysProps) {
  return (
    <ul className="space-y-2">
      {weekDates(selected).map((date) => {
        const day = days.get(date);
        if (!day) return null;
        const { text: summary, level } = summaryOf(day);
        return (
          <li key={date}>
            <button
              type="button"
              aria-pressed={date === selected}
              onClick={() => onSelect(date)}
              className={cn(
                'flex min-h-14 w-full flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2 text-start',
                LEVEL_STYLES[level],
                date === selected && 'outline outline-[3px] outline-terracotta',
              )}
            >
              <span className="font-bold">
                {weekday(date)} {dayAndMonth(date)}
              </span>
              <span className="text-sm font-semibold">{summary}</span>
              <span className="w-full text-xs">
                {day.slots
                  .map(
                    (slot) =>
                      `${slot.slot}: ${words.booked(slot.booked, slot.capacity, slot.unit)}`,
                  )
                  .join(' · ')}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
