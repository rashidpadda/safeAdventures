/** The CSV the export answers with. Task P5 moves these rules to the API. */
import type { OrderListItem } from '@safeadventures/shared';

const HEADER = ['Reference', 'Booked', 'Guest', 'Guests', 'Trips', 'Pickup', 'Total AED', 'Status'];

/**
 * Every cell is quoted, and one that a spreadsheet would run as a formula starts with an
 * apostrophe.
 */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function ordersCsv(rows: readonly OrderListItem[]): string {
  const lines = rows.map((row) => [
    row.reference,
    row.bookedAt,
    row.guestName,
    String(row.pax.adult + row.pax.child + row.pax.infant),
    row.items.map((item) => `${item.title} ${item.date} ${item.slot}`).join('; '),
    row.pickup,
    (row.totalMinor / 100).toFixed(2),
    row.status,
  ]);
  // The byte order mark makes Excel read Arabic names correctly.
  return `\uFEFF${[HEADER, ...lines].map((line) => line.map(cell).join(',')).join('\r\n')}\r\n`;
}
