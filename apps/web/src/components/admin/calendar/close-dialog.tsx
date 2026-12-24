'use client';

import type { Product } from '@safeadventures/shared';
import { ActionError } from '@/components/admin/ui/action-error';
import { Dialog } from '@/components/admin/ui/dialog';
import { Button } from '@/components/ui/button';
import { AffectedBookings } from './affected-bookings';
import { CloseFields } from './close-fields';
import { calendarStrings as words } from './strings';
import { useClosing } from './use-closing';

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
  const closing = useClosing(tour.id, start, onClosed);
  const { affected, isBusy, error } = closing;
  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={words.closeDates}
      description={words.closeBody}
      isLocked={isBusy}
      footer={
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
      }
    >
      {affected ? (
        <AffectedBookings bookings={affected} />
      ) : (
        <CloseFields
          form={closing.form}
          wrong={closing.wrong}
          tourName={tour.title.en}
          onChange={closing.change}
        />
      )}
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          <ActionError error={error} />
        </p>
      ) : null}
    </Dialog>
  );
}
