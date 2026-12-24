'use client';

import { Dialog } from '@/components/admin/ui/dialog';
import { Button } from '@/components/ui/button';
import { AffectedBookings } from './affected-bookings';
import { calendarStrings as words } from './strings';
import type { DayDraft } from './use-day-draft';

/** The same question as closing a range, for the one day of the panel. */
export function StopSalesDialog({
  draft,
  subject,
}: {
  draft: DayDraft;
  /** The day and tour being asked about. */
  subject: string;
}) {
  if (!draft.affected) return null;
  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && draft.cancelClosing()}
      title={words.stopTitle}
      description={words.stopBody}
      footer={
        <>
          <Button variant="outline" onClick={draft.cancelClosing}>
            {words.keepOpen}
          </Button>
          <Button variant="dark" onClick={() => void draft.save(true)}>
            {words.stop}
          </Button>
        </>
      }
    >
      <p className="text-sm font-bold [overflow-wrap:anywhere]">{subject}</p>
      <AffectedBookings bookings={draft.affected} />
    </Dialog>
  );
}
