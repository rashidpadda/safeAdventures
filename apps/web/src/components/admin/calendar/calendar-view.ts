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

/**
 * A day's figures. Seats and cars are never added together: the colour follows the seats, or the
 * cars on a day with no shared departure. Under 70% full, 70 to 89%, 90% and up, or closed.
 */
export function dayFigures({ isClosed, slots }: AvailabilityDay) {
  const figuresOf = (unit: 'seats' | 'vehicles') => {
    const own = slots.filter((slot) => slot.unit === unit);
    if (own.length === 0) return null;
    const sum = (of: (slot: (typeof own)[number]) => number) =>
      own.reduce((total, slot) => total + of(slot), 0);
    const capacity = sum((slot) => slot.capacity);
    return { left: sum(seatsLeft), share: capacity === 0 ? 0 : sum(seatsTaken) / capacity };
  };
  const seats = figuresOf('seats');
  const cars = figuresOf('vehicles');
  const share = (seats ?? cars)?.share ?? 0;
  const level: FillLevel = isClosed
    ? 'closed'
    : share >= 0.9
      ? 'high'
      : share >= 0.7
        ? 'mid'
        : 'low';
  return { seatsLeft: seats?.left ?? null, carsLeft: cars?.left ?? null, level };
}

/** What is booked on a day, for each unit it has. Cars stay apart from seats. */
export function bookedFigures({ slots }: AvailabilityDay) {
  return (['seats', 'vehicles'] as const).flatMap((unit) => {
    const own = slots.filter((slot) => slot.unit === unit);
    if (own.length === 0) return [];
    const booked = own.reduce((total, slot) => total + slot.booked, 0);
    const capacity = own.reduce((total, slot) => total + slot.capacity, 0);
    return [{ unit, booked, capacity }];
  });
}
