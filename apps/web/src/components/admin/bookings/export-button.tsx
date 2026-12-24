'use client';

import { Download } from 'lucide-react';
import { useState } from 'react';
import { useSignInRedirect } from '@/components/admin/ui/use-sign-in-redirect';
import { Button } from '@/components/ui/button';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { bookingsClient } from './bookings-client';
import { exportQueryOf, type ListFilters } from './list-url';
import { bookingsStrings as words } from './strings';

function save(csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'bookings.csv';
  link.click();
  URL.revokeObjectURL(url);
}

/** Downloads every booking that matches the filters, not only the page on screen. */
export function ExportButton({ filters }: { filters: ListFilters }) {
  const [outcome, setOutcome] = useState<'busy' | 'done' | 'failed' | 'signedOut' | null>(null);
  useSignInRedirect(outcome === 'signedOut');

  async function handleExport() {
    setOutcome('busy');
    const result = await (await bookingsClient()).exportCsv(exportQueryOf(filters));
    if (result.ok) save(result.data);
    setOutcome(result.ok ? 'done' : result.error === 'signedOut' ? 'signedOut' : 'failed');
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="outline"
        size="sm"
        disabled={outcome === 'busy'}
        onClick={() => void handleExport()}
      >
        <Download className="h-4 w-4" aria-hidden />
        {outcome === 'busy' ? words.exporting : words.exportCsv}
      </Button>
      <p role="status" className="text-xs text-ink-muted">
        {outcome === 'done' ? words.exportDone(isMockDataEnabled) : null}
        {outcome === 'failed' ? words.exportFailed : null}
      </p>
    </div>
  );
}
