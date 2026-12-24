'use client';

import { ActionError } from '@/components/admin/ui/action-error';
import type { OrderDetail } from '@safeadventures/shared';
import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/admin/ui/dialog';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { Button } from '@/components/ui/button';
import { Field, TextArea } from '@/components/ui/field';
import { bookingsClient } from '../bookings-client';
import { refundMinorFor, type CancelOptions, type RefundChoice } from './cancel-choices';
import { RefundFields } from './refund-fields';
import { detailStrings as words } from './strings';

/** Mounted while open, so each opening starts empty. */
export function CancelDialog({
  order,
  options,
  onClose,
  onCancelled,
}: {
  order: OrderDetail;
  options: CancelOptions;
  onClose: () => void;
  onCancelled: (refundMinor: number) => void;
}) {
  // One choice is no choice: keeping the money needs no click.
  const [choice, setChoice] = useState<RefundChoice | null>(
    options.choices.length === 1 ? 'none' : null,
  );
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [isTooHigh, setTooHigh] = useState(false);
  const { isBusy, error, run } = useClientAction();
  const refundMinor = choice && refundMinorFor(choice, amount, options.refundableMinor);
  const isComplete = typeof refundMinor === 'number' && reason.trim() !== '';

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (typeof refundMinor !== 'number' || !isComplete) return;
    setTooHigh(false);
    const result = await run(async () =>
      (await bookingsClient()).cancel(order.id, { reason, refundMinor }),
    );
    if (result?.ok) onCancelled(result.data.refundMinor);
    else if (result?.error === 'refused') setTooHigh(result.reason === 'refund_too_high');
  }

  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={words.cancelTitle(order.reference)}
      description={words.cancelMoney[options.money]}
      isLocked={isBusy}
      footer={
        <>
          <Button variant="outline" disabled={isBusy} onClick={onClose}>
            {words.keep}
          </Button>
          <Button
            type="submit"
            form="cancel-booking"
            variant="dark"
            disabled={!isComplete || isBusy}
          >
            {words.confirmCancel}
          </Button>
        </>
      }
    >
      <form
        id="cancel-booking"
        className="space-y-4"
        onSubmit={(event) => void handleSubmit(event)}
      >
        {options.money === 'keepOnly' ? (
          <p className="text-sm font-semibold">{words.noRefundPermission}</p>
        ) : null}
        {options.choices.length > 1 ? (
          <RefundFields
            options={options}
            choice={choice}
            amount={amount}
            onChoice={setChoice}
            onAmount={setAmount}
          />
        ) : null}
        <Field id="cancel-reason" label={words.reason}>
          {(field) => (
            <TextArea
              {...field}
              required
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          )}
        </Field>
        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            <ActionError error={error} message={isTooHigh ? words.refundTooHigh : undefined} />
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
