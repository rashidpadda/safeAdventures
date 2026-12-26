'use client';

import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { ClientResult } from '@/lib/admin-api/client-result';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { kitStrings } from './strings';
import { useSignInRedirect } from './use-sign-in-redirect';

const words = kitStrings.csv;

function save(csv: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** Downloads the CSV that `load` answers with. */
export function CsvExportButton({
  fileName,
  load,
}: {
  fileName: string;
  load: () => Promise<ClientResult<string>>;
}) {
  const [outcome, setOutcome] = useState<
    'busy' | 'done' | 'failed' | 'tooLarge' | 'signedOut' | null
  >(null);
  useSignInRedirect(outcome === 'signedOut');

  async function handleExport() {
    setOutcome('busy');
    const result = await load();
    if (result.ok) save(result.data, fileName);
    if (result.ok) return setOutcome('done');
    // The screen's filters are always well formed, so a refusal here is the row limit.
    if (result.error === 'refused') return setOutcome('tooLarge');
    setOutcome(result.error === 'signedOut' ? 'signedOut' : 'failed');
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
        {outcome === 'busy' ? words.exporting : words.export}
      </Button>
      <p role="status" className="text-xs text-ink-muted">
        {outcome === 'done' ? words.done(isMockDataEnabled) : null}
        {outcome === 'failed' ? words.failed : null}
        {outcome === 'tooLarge' ? words.tooLarge : null}
      </p>
    </div>
  );
}
