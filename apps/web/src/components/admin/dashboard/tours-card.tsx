'use client';

import { formatMoney, type Permission, type TourRow } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { DataTable, type DataTableColumn } from '@/components/admin/ui/data-table';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { dashboardClient } from './dashboard-client';
import { dashboardStrings as words } from './strings';
import { lastSevenDays, percentText } from './summary';

type Row = TourRow;
const headers = words.tourColumns;
const COLUMNS: DataTableColumn<Row>[] = [
  { id: 'tour', header: headers.tour, cell: (row) => row.title, isRowHeader: true },
  { id: 'bookings', header: headers.bookings, align: 'end', cell: (row) => row.bookings },
  { id: 'guests', header: headers.guests, align: 'end', cell: (row) => row.guests },
  {
    id: 'revenue',
    header: headers.revenue,
    align: 'end',
    cell: (row) => formatMoney(row.revenueMinor, 'AED', 'en'),
  },
  { id: 'filled', header: headers.filled, align: 'end', cell: (row) => percentText(row.fillRate) },
];

/** Rendered only for `reports.read`, so the report is not even asked for without it. */
export function ToursCard({
  today,
  permissions,
}: {
  today: string;
  permissions: readonly Permission[];
}) {
  const { state, reload } = useClientQuery(today, async () =>
    (await dashboardClient(permissions)).tourReport(lastSevenDays(today)),
  );

  function content() {
    if (state.status === 'loading') return <StatePanel kind="loading" />;
    if (state.status === 'error') return <StatePanel kind="error" onRetry={reload} />;
    if (state.data.rows.length === 0)
      return <p className="text-sm text-ink-muted">{words.noTours}</p>;
    const { totals } = state.data;
    return (
      <DataTable
        footer={{
          tour: words.allTours,
          bookings: totals.bookings,
          guests: totals.guests,
          revenue: formatMoney(totals.revenueMinor, 'AED', 'en'),
          filled: percentText(totals.fillRate),
        }}
        label={words.toursTable}
        columns={COLUMNS}
        rows={state.data.rows}
        getRowKey={(row) => row.productId}
      />
    );
  }

  return (
    <Card title={words.tours} description={words.toursNote}>
      {content()}
    </Card>
  );
}
