import { gulfDate, type AvailabilityDay } from '@safeadventures/shared';
import { cn } from '@/lib/cn';
import type { FillLevel } from './calendar-view';
import { monthName } from './date-words';
import { summaryOf } from './day-summary';

export const LEVEL_STYLES: Record<FillLevel, string> = {
  low: 'bg-surface border-line',
  mid: 'bg-status-warning-bg text-status-warning-text border-line',
  high: 'bg-status-danger-bg text-status-danger-text border-line',
  closed: 'bg-ink text-white border-ink',
};

/** A day of the grid: a button that selects it, named with its date and seats. */
export function DayCell({
  day,
  isSelected,
  onSelect,
}: {
  day: AvailabilityDay;
  isSelected: boolean;
  onSelect: (date: string) => void;
}) {
  const { text: summary, short, level } = summaryOf(day);
  const isToday = day.date === gulfDate(new Date());
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      aria-current={isToday ? 'date' : undefined}
      onClick={() => onSelect(day.date)}
      className={cn(
        'flex min-h-14 w-full min-w-0 flex-col items-start gap-1 rounded-lg border p-1 text-start sm:p-2',
        LEVEL_STYLES[level],
        // A ring, not an outline: the focus outline must still show on the selected day.
        isSelected && 'ring-[3px] ring-terracotta',
      )}
    >
      <span className={cn('text-sm font-bold', isToday && 'underline decoration-2')}>
        {Number(day.date.slice(8))}
      </span>
      {/* The full name is read out; phones only have room to show the number of seats. */}
      <span className="sr-only">{` ${monthName(day.date)}: ${summary}`}</span>
      <span aria-hidden className="text-[11px] font-semibold leading-tight sm:text-xs">
        <span className="sm:hidden">{short}</span>
        <span className="hidden sm:inline">{summary}</span>
      </span>
    </button>
  );
}
