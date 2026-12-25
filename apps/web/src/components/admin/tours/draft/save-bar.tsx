'use client';

import { ActionError } from '@/components/admin/ui/action-error';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { draftStrings as words } from './strings';
import { useKeepFocusClear } from '@/components/admin/ui/use-keep-focus-clear';
import type { TourDraft } from './use-tour-draft';

/** Shown while something is unsaved. On phones it sits above the bottom bar. */
export function SaveBar({ draft }: { draft: TourDraft }) {
  const bar = useRef<HTMLElement>(null);
  const isShown = draft.changedNames.length > 0;
  useKeepFocusClear(bar, isShown);
  if (!isShown) return null;
  function problemText() {
    // Named, because the box may be on a tab that is not open.
    if (draft.markedNames.length > 0) return words.invalid(draft.markedNames);
    if (draft.isSlugTaken) return words.slugTaken;
    if (draft.isStale) return words.stale;
    if (draft.isBelowTaken) return words.belowTaken;
    if (draft.isLastPriced) return words.lastPriced;
    if (draft.error === 'signedOut') {
      return <ActionError error={draft.error} message={words.sessionEnded} />;
    }
    return draft.error ? <ActionError error={draft.error} /> : null;
  }
  const problem = problemText();
  return (
    <section
      ref={bar}
      aria-label={words.region}
      className="sticky bottom-[69px] z-20 flex flex-wrap items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-card sm:bottom-4"
    >
      <p className="line-clamp-2 min-w-0 flex-1 text-sm font-semibold">
        {words.summary(draft.changedNames)}
      </p>
      {/* Light on the dark bar: the outline style alone is dark ink. */}
      <Button
        variant="outline"
        size="sm"
        className="bg-transparent text-white shadow-[0_0_0_1.5px_rgba(255,255,255,0.7)] hover:bg-white/10"
        disabled={draft.isBusy}
        onClick={draft.discard}
      >
        {words.discard}
      </Button>
      <Button size="sm" disabled={draft.isBusy} onClick={() => void draft.save()}>
        {draft.isBusy ? words.saving : words.save}
      </Button>
      {draft.conflictNames.length > 0 ? (
        <div role="alert" className="flex w-full flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-sm font-medium text-amber">
            {words.changedByOther(draft.conflictNames)}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="bg-transparent text-white shadow-[0_0_0_1.5px_rgba(255,255,255,0.7)] hover:bg-white/10"
            disabled={draft.isBusy}
            onClick={draft.discardConflicts}
          >
            {words.discardTheirs}
          </Button>
        </div>
      ) : null}
      {problem ? (
        <p role="alert" className="w-full text-sm font-medium text-amber">
          {problem}
        </p>
      ) : null}
    </section>
  );
}
