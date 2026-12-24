/** Dates and seat sums of the calendar. Month and week views both work from these. Pure. */
import { seatsLeft, seatsTaken, type AvailabilityDay } from '@safeadventures/shared';

export type CalendarView = 'month' | 'week';

const dayOf = (date: string) => new Date(`${date}T00:00:00Z`);
const textOf = (day: Date) => day.toISOString().slice(0, 10);

function addDays(date: string, days: number): string {
  const day = dayOf(date);
  day.setUTCDate(day.getUTCDate() + days);
  return textOf(day);
}

/** 0 for Monday. */
const weekdayOf = (date: string) => (dayOf(date).getUTCDay() + 6) % 7;

export function weekDates(date: string): string[] {
  const monday = addDays(date, -weekdayOf(date));
  return Array.from({ length: 7 }, (_, offset) => addDays(monday, offset));
}

/** The weeks of a month (`YYYY-MM`); days of other months are null. */
export function monthGrid(month: string): (string | null)[][] {
  const weeks: (string | null)[][] = [];
  for (let monday = weekDates(`${month}-01`)[0] ?? ''; ; monday = addDays(monday, 7)) {
    const week = weekDates(monday).map((date) => (date.startsWith(month) ? date : null));
    if (week.every((date) => date === null)) return weeks;
    weeks.push(week);
  }
}

/** The months that must be read to show this view around `date`. */
export function monthsNeeded(date: string, view: CalendarView): string[] {
  const dates = view === 'week' ? weekDates(date) : [date];
  return [...new Set(dates.map((entry) => entry.slice(0, 7)))];
}

export function shiftMonth(date: string, step: number): string {
  const day = dayOf(`${date.slice(0, 7)}-01`);
  day.setUTCMonth(day.getUTCMonth() + step);
  return textOf(day);
}

export const shiftWeek = (date: string, step: number) => addDays(date, step * 7);

export type FillLevel = 'low' | 'mid' | 'high' | 'closed';

/** Under 70% full, 70 to 89%, 90% and up, or closed. */
export function dayFigures({ isClosed, slots }: AvailabilityDay) {
  const sum = (of: (slot: (typeof slots)[number]) => number) =>
    slots.reduce((total, slot) => total + of(slot), 0);
  const capacity = sum((slot) => slot.capacity);
  const taken = sum(seatsTaken);
  const share = capacity === 0 ? 0 : taken / capacity;
  const level: FillLevel = isClosed
    ? 'closed'
    : share >= 0.9
      ? 'high'
      : share >= 0.7
        ? 'mid'
        : 'low';
  return { capacity, taken, left: sum(seatsLeft), level };
}
