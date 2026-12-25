/** The CSV the export answers with. Task P5 moves these rules to the API. */
import type { OrderListItem } from '@safeadventures/shared';
import { csvOf } from '../csv.ts';

const HEADER = ['Reference', 'Booked', 'Guest', 'Guests', 'Trips', 'Pickup', 'Total AED', 'Status'];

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
  return csvOf(HEADER, lines);
}
