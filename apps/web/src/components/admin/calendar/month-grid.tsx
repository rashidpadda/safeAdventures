import type { AvailabilityDay } from '@safeadventures/shared';
import { monthGrid } from './calendar-view';
import { DayCell } from './day-cell';
import { calendarStrings as words } from './strings';

export interface DaysProps {
  days: ReadonlyMap<string, AvailabilityDay>;
  selected: string;
  onSelect: (date: string) => void;
}

export function MonthGrid({ days, selected, onSelect }: DaysProps) {
  return (
    <div className="space-y-1">
      <div aria-hidden className="grid grid-cols-7 gap-1 text-center text-xs font-bold">
        {words.weekdays.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      {monthGrid(selected.slice(0, 7)).map((week, index) => (
        <div key={index} className="grid grid-cols-7 gap-1">
          {week.map((date, column) => {
            const day = date ? days.get(date) : undefined;
            return day ? (
              <DayCell
                key={day.date}
                day={day}
                isSelected={day.date === selected}
                onSelect={onSelect}
              />
            ) : (
              <span key={column} />
            );
          })}
        </div>
      ))}
    </div>
  );
}
