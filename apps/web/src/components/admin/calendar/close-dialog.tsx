'use client';

import type { Product } from '@safeadventures/shared';
import { ActionError } from '@/components/admin/ui/action-error';
import { Dialog } from '@/components/admin/ui/dialog';
import { Button } from '@/components/ui/button';
import { AffectedBookings } from './affected-bookings';
import { CloseFields } from './close-fields';
import { calendarStrings as words } from './strings';
import { useClosing } from './use-closing';

function CloseButtons({
  closing,
  onClose,
  onDone,
}: {
  closing: ReturnType<typeof useClosing>;
  onClose: () => void;
  onDone: () => void;
}) {
  const { affected, closed, isBusy } = closing;
  if (closed) {
    return (
      <Button variant="dark" onClick={onDone}>
        {words.done}
      </Button>
    );
  }
  return (
    <>
      <Button variant="outline" disabled={isBusy} onClick={affected ? closing.back : onClose}>
        {affected ? words.back : words.cancel}
      </Button>
      <Button
        variant="dark"
        disabled={isBusy}
        onClick={() => void (affected ? closing.close() : closing.preview())}
      >
        {affected ? words.confirmClose : words.check}
      </Button>
    </>
  );
}

export function CloseDialog({
  tour,
  start,
  onClose,
  onClosed,
}: {
  tour: Product;
  start: string;
  onClose: () => void;
  onClosed: () => void;
}) {
  const closing = useClosing(tour.id, start);
  const { affected, closed, isBusy, error } = closing;
  // Once the days are closed, however the dialog is left, the calendar reads again.
  const leave = closed ? onClosed : onClose;
  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && leave()}
      title={words.closeDates}
      description={words.closeBody}
      isLocked={isBusy}
      footer={<CloseButtons closing={closing} onClose={onClose} onDone={onClosed} />}
    >
      {closed ? (
        <>
          <p className="text-sm font-bold">{words.closedDone(closed.closedDays)}</p>
          <AffectedBookings bookings={closed.bookings} />
        </>
      ) : affected ? (
        <AffectedBookings bookings={affected} />
      ) : (
        <CloseFields
          form={closing.form}
          wrong={closing.wrong}
          tourName={tour.title.en}
          onChange={closing.change}
        />
      )}
      {error && !isBusy ? (
        <p role="alert" className="text-sm font-medium text-danger">
          <ActionError error={error} />
        </p>
      ) : null}
    </Dialog>
  );
}
