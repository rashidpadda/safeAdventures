'use client';

import { useRef } from 'react';
import { ActionError } from '@/components/admin/ui/action-error';
import { Dialog } from '@/components/admin/ui/dialog';
import { useKeepFocusClear } from '@/components/admin/ui/use-keep-focus-clear';
import { Button } from '@/components/ui/button';
import { settingsStrings as words } from './strings';
import type { SettingsDraft } from './use-settings-draft';

/** Light on the dark bar: the outline style alone is dark ink. */
const ON_DARK =
  'bg-transparent text-white shadow-[0_0_0_1.5px_rgba(255,255,255,0.7)] hover:bg-white/10';

function PauseDialog({ draft }: { draft: SettingsDraft }) {
  return (
    <Dialog
      isOpen={draft.isAsking}
      onOpenChange={(isOpen) => !isOpen && draft.cancelPause()}
      title={words.pauseTitle}
      description={words.pauseBody}
      footer={
        <>
          <Button variant="outline" onClick={draft.cancelPause}>
            {words.keepOpen}
          </Button>
          <Button variant="dark" onClick={draft.confirmPause}>
            {words.pause}
          </Button>
        </>
      }
    >
      {null}
    </Dialog>
  );
}

/** Shown while something is unsaved. On phones it sits above the bottom bar. */
export function SettingsBar({ draft }: { draft: SettingsDraft }) {
  const bar = useRef<HTMLElement>(null);
  const isShown = draft.changed.length > 0;
  useKeepFocusClear(bar, isShown);
  if (!isShown) return null;
  return (
    <section
      ref={bar}
      aria-label={words.unsaved}
      className="sticky bottom-[69px] z-20 flex flex-wrap items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-card sm:bottom-4"
    >
      <p className="line-clamp-2 min-w-0 flex-1 text-sm font-semibold">
        {words.summary(draft.changed.map((field) => words.labels[field]))}
      </p>
      <Button
        variant="outline"
        size="sm"
        className={ON_DARK}
        disabled={draft.isBusy}
        onClick={draft.discard}
      >
        {words.discard}
      </Button>
      <Button size="sm" disabled={draft.isBusy} onClick={draft.save}>
        {draft.isBusy ? words.saving : words.save}
      </Button>
      {draft.conflicts.length > 0 ? (
        <div role="alert" className="flex w-full flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-sm font-medium text-amber">
            {words.changedByOther(draft.conflicts.map((field) => words.labels[field]))}
          </p>
          <Button variant="outline" size="sm" className={ON_DARK} onClick={draft.discardConflicts}>
            {words.discardTheirs}
          </Button>
        </div>
      ) : null}
      {draft.invalid.length > 0 ? (
        <p role="alert" className="w-full text-sm font-medium text-amber">
          {words.invalid(draft.invalid.map((field) => words.labels[field]))}
        </p>
      ) : null}
      {draft.error ? (
        <p role="alert" className="w-full text-sm font-medium text-amber">
          <ActionError error={draft.error} message={draft.isStale ? words.stale : undefined} />
        </p>
      ) : null}
      <PauseDialog draft={draft} />
    </section>
  );
}
