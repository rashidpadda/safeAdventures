/** Dates as the admin shows them: English, Gulf time. */
const day = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const moment = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Asia/Dubai',
});

/** A calendar day (YYYY-MM-DD), such as "Sat 9 Jan 2027". */
export function formatDay(isoDate: string): string {
  return day.format(new Date(`${isoDate}T00:00:00Z`)).replaceAll(',', '');
}

/** A moment, such as "10 Jan 2027, 01:12". */
export function formatMoment(timestamp: string): string {
  return moment.format(new Date(timestamp)).replace(' at ', ', ');
}
