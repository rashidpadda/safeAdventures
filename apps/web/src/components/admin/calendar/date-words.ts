/** A calendar date in words. The date is a plain day, so no time zone may move it. */
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );

export const monthTitle = (date: string) => format(date, { month: 'long', year: 'numeric' });
export const monthName = (date: string) => format(date, { month: 'long' });
export const dayAndMonth = (date: string) => format(date, { day: 'numeric', month: 'long' });
export const dayMonthYear = (date: string) =>
  format(date, { day: 'numeric', month: 'long', year: 'numeric' });
export const fullDay = (date: string) =>
  format(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const weekday = (date: string) => format(date, { weekday: 'short' });
