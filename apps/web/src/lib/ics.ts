/**
 * iCalendar (.ics) for a booking: one event per trip, start time in Asia/Dubai (UTC+4, no
 * daylight saving). Pure, so it is unit tested. No end time is written because the order does not
 * store a trip length; an event with only DTSTART is valid and shows at its start time.
 */

export interface IcsTrip {
  /** Stable id of the trip (order item id). */
  id: string;
  title: string;
  /** "YYYY-MM-DD" */
  date: string;
  /** "HH:mm" */
  time: string;
  /** Extra lines for the event description, such as guests. */
  description?: string;
  location?: string;
}

/** Escapes text values: backslash, semicolon, comma and line breaks (RFC 5545 section 3.3.11). */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/** Folds a content line to at most 75 octets per line, continuation lines start with a space. */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines lose one octet to the space
    if (size + bytes > limit) {
      parts.push(current);
      current = '';
      size = 0;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const stamp = (date: Date) =>
  date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');

/** "2027-01-09" and "14:30" -> "20270109T143000" (local to Asia/Dubai). */
export function icsLocal(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  return `${date.replaceAll('-', '')}T${time.replace(':', '')}00`;
}

/** The calendar text with CRLF line endings. Trips with an unusable date or time are skipped. */
export function buildIcs(input: {
  reference: string;
  trips: readonly IcsTrip[];
  now?: Date;
}): string {
  const now = stamp(input.now ?? new Date());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Safe Adventures//Booking//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Dubai',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0400',
    'TZOFFSETTO:+0400',
    'TZNAME:GST',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];
  for (const trip of input.trips) {
    const start = icsLocal(trip.date, trip.time);
    if (!start) continue;
    const description = [`Booking ${input.reference}`, trip.description].filter(Boolean).join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${input.reference}-${trip.id}@safeadventures`,
      `DTSTAMP:${now}`,
      `DTSTART;TZID=Asia/Dubai:${start}`,
      `SUMMARY:${escapeIcsText(trip.title)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
    );
    if (trip.location) lines.push(`LOCATION:${escapeIcsText(trip.location)}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}
