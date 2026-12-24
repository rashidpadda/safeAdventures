/** What the dashboard works out from its data. Pure, so it is tested without React. */
import { dashboardStrings } from './strings.ts';

/** Whole percent against the same day last week; null when there is nothing to compare with. */
export function weekChangeOf(todayMinor: number, lastWeekMinor: number): number | null {
  if (lastWeekMinor === 0) return null;
  return Math.round(((todayMinor - lastWeekMinor) / lastWeekMinor) * 100);
}

/** Takes any source name, so a source added to the contract later is not counted as the website. */
export function websiteBookingsOf(
  bySource: readonly { source: string; bookings: number }[],
): number {
  return bySource.find((entry) => entry.source === 'web')?.bookings ?? 0;
}

export function greetingOf(now: Date, fullName: string): string {
  const gulfHour = (now.getUTCHours() + 4) % 24;
  const part = gulfHour < 12 ? 'morning' : gulfHour < 17 ? 'afternoon' : 'evening';
  return `${dashboardStrings.greeting[part]}, ${fullName.trim().split(/\s+/)[0]}`;
}

export function lastSevenDays(today: string): { from: string; to: string } {
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - 6 * 24 * 60 * 60 * 1000);
  return { from: from.toISOString().slice(0, 10), to: today };
}

export function percentText(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`;
}
