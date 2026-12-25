'use client';

import { CsvExportButton } from '@/components/admin/ui/csv-export-button';
import { bookingsClient } from './bookings-client';
import { exportQueryOf, type ListFilters } from './list-url';

/** Downloads every booking that matches the filters, not only the page on screen. */
export function ExportButton({ filters }: { filters: ListFilters }) {
  return (
    <CsvExportButton
      fileName="bookings.csv"
      load={async () => (await bookingsClient()).exportCsv(exportQueryOf(filters))}
    />
  );
}
