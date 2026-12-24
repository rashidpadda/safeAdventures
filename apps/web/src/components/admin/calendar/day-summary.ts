import type { AvailabilityDay } from '@safeadventures/shared';
import { dayFigures } from './calendar-view';
import { calendarStrings as words } from './strings';

/** What a day has left, in words: seats and cars side by side, never as one number. */
export function summaryOf(day: AvailabilityDay) {
  const { seatsLeft, carsLeft, level } = dayFigures(day);
  const parts = [
    seatsLeft === null ? null : words.left(seatsLeft),
    carsLeft === null ? null : words.carsLeft(carsLeft),
  ].filter((part) => part !== null);
  const text = day.isClosed ? words.closed : parts.join(', ') || words.noDepartures;
  return { text, level, short: day.isClosed ? '×' : String(seatsLeft ?? carsLeft ?? '–') };
}
