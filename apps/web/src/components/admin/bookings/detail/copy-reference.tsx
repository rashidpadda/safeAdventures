'use client';

import { Copy } from 'lucide-react';
import { useState } from 'react';
import { detailStrings as words } from './strings';

export function CopyReference({ reference }: { reference: string }) {
  const [outcome, setOutcome] = useState<string | null>(null);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(reference);
      setOutcome(words.copied);
    } catch {
      setOutcome(words.copyFailed);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        aria-label={words.copyReference}
        className="grid h-11 w-11 place-items-center rounded-xl text-ink hover:bg-stone focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-ink"
        onClick={() => void handleCopy()}
      >
        <Copy className="h-4 w-4" aria-hidden />
      </button>
      <span role="status" className="text-xs text-ink-muted">
        {outcome}
      </span>
    </span>
  );
}
