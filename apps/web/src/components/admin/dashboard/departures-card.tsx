'use client';

import type { Dashboard } from '@safeadventures/shared';
import { useState } from 'react';
import { Card } from '@/components/admin/ui/card';
import { DataTable, type DataTableColumn } from '@/components/admin/ui/data-table';
import { useMediaQuery } from '@/components/admin/ui/use-media-query';
import { Button } from '@/components/ui/button';
import { moduleSource } from '@/lib/admin-api/registry';
import { ManifestDialog } from '../calendar/manifest-dialog';
import { calendarStrings } from '../calendar/strings';
import { dashboardStrings as words } from './strings';

type Departure = Dashboard['departures'][number];

const COLUMNS: DataTableColumn<Departure>[] = [
  { id: 'time', header: words.columns.time, cell: (row) => row.time, isRowHeader: true },
  {
    id: 'tour',
    header: words.columns.tour,
    cell: (row) => (
      <>
        <span className="block font-bold">{row.title}</span>
        <span className="block text-xs text-ink-muted">{row.variant}</span>
      </>
    ),
  },
  { id: 'guests', header: words.columns.guests, align: 'end', cell: (row) => row.guests },
  {
    id: 'seats',
    header: words.columns.seats,
    align: 'end',
    cell: (row) => `${row.booked} / ${row.capacity}`,
  },
];

const keyOf = (row: Departure) => `${row.time}-${row.productId}-${row.variant}`;

/** A list on phones, as on the mobile Today board; a table on wider screens. */
function Departures({ rows }: { rows: readonly Departure[] }) {
  const isPhone = useMediaQuery('(max-width: 639px)');
  if (!isPhone) {
    return (
      <DataTable label={words.departuresTable} columns={COLUMNS} rows={rows} getRowKey={keyOf} />
    );
  }
  return (
    <ul className="divide-y divide-line">
      {rows.map((row) => (
        <li key={keyOf(row)} className="flex gap-3 py-3 first:pt-0 last:pb-0">
          <span className="w-12 shrink-0 font-extrabold">{row.time}</span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">{row.title}</span>
            <span className="block text-xs text-ink-muted">{row.variant}</span>
          </span>
          <span className="text-end text-sm font-semibold">
            {row.booked} / {row.capacity}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function DeparturesCard({
  rows,
  date,
}: {
  rows: readonly Departure[];
  /** The day these departures are for, which the guest list must match. */
  date: string;
}) {
  const [isListing, setListing] = useState(false);
  // The list is the calendar's: without its data there is nothing to open.
  const source = moduleSource('calendar');
  const hasGuestList = rows.length > 0 && (source === 'mock' || source === 'live');
  return (
    <Card title={words.departures}>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-muted">{words.noDepartures}</p>
      ) : (
        <Departures rows={rows} />
      )}
      {hasGuestList ? (
        <Button variant="outline" size="sm" className="mt-3" onClick={() => setListing(true)}>
          {calendarStrings.guestList}
        </Button>
      ) : null}
      {isListing ? <ManifestDialog date={date} onClose={() => setListing(false)} /> : null}
    </Card>
  );
}
