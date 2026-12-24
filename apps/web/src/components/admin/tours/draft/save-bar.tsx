'use client';

import { useRef } from 'react';
import { kitStrings } from '@/components/admin/ui/strings';
import { Button } from '@/components/ui/button';
import { draftStrings as words } from './strings';
import { useKeepFocusClear } from './use-keep-focus-clear';
import type { TourDraft } from './use-tour-draft';

/** Shown while something is unsaved. On phones it sits above the bottom bar. */
export function SaveBar({ draft }: { draft: TourDraft }) {
  const bar = useRef<HTMLElement>(null);
  const isShown = draft.changed.length > 0;
  useKeepFocusClear(bar, isShown);
  if (!isShown) return null;
  function problemText() {
    // Named, because the field may be on the tab that is not open.
    const marked = draft.changed.filter((field) => draft.errors[field]);
    if (marked.length > 0) return words.invalid(marked.map((field) => words.fields[field]));
    if (draft.isSlugTaken) return words.slugTaken;
    return draft.error ? kitStrings.actionErrors[draft.error] : null;
  }
  const problem = problemText();
  return (
    <section
      ref={bar}
      aria-label={words.region}
      className="sticky bottom-[69px] z-20 flex flex-wrap items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-card sm:bottom-4"
    >
      <p className="line-clamp-2 min-w-0 flex-1 text-sm font-semibold">
        {words.summary(draft.changed.map((field) => words.fields[field]))}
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
      {problem ? (
        <p role="alert" className="w-full text-sm font-medium text-amber">
          {problem}
        </p>
      ) : null}
    </section>
  );
}
