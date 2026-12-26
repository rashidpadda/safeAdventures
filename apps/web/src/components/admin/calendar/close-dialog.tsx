'use client';

import type { Product } from '@safeadventures/shared';
import { useEffect, useRef, type FormEvent } from 'react';
import { ActionError } from '@/components/admin/ui/action-error';
import { Dialog } from '@/components/admin/ui/dialog';
import { useRefusedFocus } from '@/components/admin/ui/use-refused-focus';
import { Button } from '@/components/ui/button';
import { AffectedBookings } from './affected-bookings';
import { CloseFields } from './close-fields';
import { dayMonthYear } from './date-words';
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
  const back = useRef<HTMLSpanElement>(null);
  const isAsking = affected !== null && !closed;
  // The question takes the keyboard to "Back", so a second Enter cannot close the days.
  useEffect(() => {
    if (isAsking) back.current?.querySelector('button')?.focus();
  }, [isAsking]);
  if (closed) {
    return (
      <Button variant="dark" onClick={onDone}>
        {words.done}
      </Button>
    );
  }
  return (
    <>
      <span ref={back}>
        <Button variant="outline" disabled={isBusy} onClick={affected ? closing.back : onClose}>
          {affected ? words.back : words.cancel}
        </Button>
      </span>
      {/* Keyed apart: the button that closes is never the one that was just pressed. */}
      <Button
        key={affected ? 'close' : 'check'}
        type="submit"
        form="close-days"
        variant="dark"
        disabled={isBusy}
      >
        {affected ? words.confirmClose : words.check}
      </Button>
    </>
  );
}

export function CloseDialog({
  tour,
  start,
  today,
  onClose,
  onClosed,
}: {
  tour: Product;
  start: string;
  today: string;
  onClose: () => void;
  onClosed: () => void;
}) {
  const closing = useClosing(tour.id, start, today);
  const { affected, closed, isBusy, error } = closing;
  const { container, refuse } = useRefusedFocus<HTMLFormElement>();
  const isWrong = closing.wrong.length > 0;
  useEffect(() => {
    if (isWrong) refuse();
  }, [isWrong, refuse]);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!isBusy) void (affected ? closing.close() : closing.preview());
  }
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
      ) : (
        <form ref={container} id="close-days" noValidate className="space-y-3" onSubmit={submit}>
          {affected ? (
            <>
              {/* Said again here: this is the step that closes them. */}
              <p className="text-sm font-bold [overflow-wrap:anywhere]">
                {words.range(dayMonthYear(closing.form.from), dayMonthYear(closing.form.to))}
                {` · ${closing.form.isEveryTour ? words.allTours : tour.title.en}`}
              </p>
              <AffectedBookings bookings={affected} />
            </>
          ) : (
            <CloseFields
              form={closing.form}
              wrong={closing.wrong}
              tourName={tour.title.en}
              today={today}
              onChange={closing.change}
            />
          )}
        </form>
      )}
      {error && !isBusy ? (
        <p role="alert" className="text-sm font-medium text-danger">
          <ActionError
            error={error}
            message={closing.refusal ? words.refusals[closing.refusal] : undefined}
          />
        </p>
      ) : null}
    </Dialog>
  );
}
