'use client';

import { useEffect, useRef } from 'react';
import { DayCell } from './day-cell';
import { weekday } from './date-words';
import type { DaysProps } from './month-grid';
import { calendarStrings as words } from './strings';

/** The phone's way through a month: a row of days, scrolled to the selected one. */
export function DayStrip({ days, selected, onSelect }: DaysProps) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    list.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [selected]);
  // `relative` keeps each day's screen-reader text inside the scrolling row.
  return (
    <ul ref={list} aria-label={words.days} className="relative flex gap-2 overflow-x-auto p-1">
      {[...days.values()]
        .filter((day) => day.date.startsWith(selected.slice(0, 7)))
        .map((day) => (
          <li key={day.date} className="w-14 shrink-0 text-center">
            <span aria-hidden className="text-xs font-bold">
              {weekday(day.date)}
            </span>
            <DayCell day={day} isSelected={day.date === selected} onSelect={onSelect} />
          </li>
        ))}
    </ul>
  );
}
