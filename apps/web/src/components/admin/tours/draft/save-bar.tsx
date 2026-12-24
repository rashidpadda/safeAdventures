'use client';

import { kitStrings } from '@/components/admin/ui/strings';
import { Button } from '@/components/ui/button';
import { draftStrings as words } from './strings';
import type { TourDraft } from './use-tour-draft';

/** Shown while something is unsaved. On phones it sits above the bottom bar. */
export function SaveBar({ draft }: { draft: TourDraft }) {
  if (draft.changed.length === 0) return null;
  function problemText() {
    if (Object.values(draft.errors).some(Boolean)) return words.invalid;
    if (draft.isSlugTaken) return words.slugTaken;
    return draft.error ? kitStrings.actionErrors[draft.error] : null;
  }
  const problem = problemText();
  return (
    <section
      aria-label={words.region}
      className="sticky bottom-[69px] z-20 flex flex-wrap items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-card sm:bottom-4"
    >
      <p className="min-w-0 flex-1 text-sm font-semibold">
        {words.summary(draft.changed.map((field) => words.fields[field]))}
      </p>
      <Button variant="outline" size="sm" disabled={draft.isBusy} onClick={draft.discard}>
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
