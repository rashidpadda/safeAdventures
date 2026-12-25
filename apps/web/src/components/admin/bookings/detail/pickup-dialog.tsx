'use client';

import { ActionError } from '@/components/admin/ui/action-error';
import type { OrderDetail } from '@safeadventures/shared';
import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/admin/ui/dialog';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { Button } from '@/components/ui/button';
import { Field, TextArea, TextInput } from '@/components/ui/field';
import { bookingsClient } from '../bookings-client';
import { detailStrings as words } from './strings';

/** Mounted while open, so it starts from what is stored now. */
export function PickupDialog({
  order,
  onClose,
  onSaved,
}: {
  order: OrderDetail;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [pickup, setPickup] = useState(order.pickup);
  const [requests, setRequests] = useState(order.requests);
  const { isBusy, error, run } = useClientAction();
  const [isStale, setStale] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const { updatedAt } = order;
    const result = await run(async () =>
      (await bookingsClient()).updatePickup(order.id, { pickup, requests, updatedAt }),
    );
    if (result?.ok) onSaved();
    else if (result?.error === 'refused') setStale(result.reason === 'version_conflict');
  }

  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={words.pickupTitle}
      description={words.pickupBody}
      isLocked={isBusy}
      footer={
        isStale ? (
          // Reloads the booking; the dialog opens again on what is stored now.
          <Button type="button" onClick={onSaved}>
            {words.reload}
          </Button>
        ) : (
          <Button type="submit" form="booking-pickup" disabled={isBusy}>
            {words.save}
          </Button>
        )
      }
    >
      <form
        id="booking-pickup"
        className="space-y-4"
        onSubmit={(event) => void handleSubmit(event)}
      >
        <Field id="pickup" label={words.pickupField}>
          {(field) => (
            <TextInput
              {...field}
              maxLength={200}
              value={pickup}
              onChange={(event) => setPickup(event.target.value)}
            />
          )}
        </Field>
        <Field id="requests" label={words.requestsField}>
          {(field) => (
            <TextArea
              {...field}
              maxLength={500}
              value={requests}
              onChange={(event) => setRequests(event.target.value)}
            />
          )}
        </Field>
        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            <ActionError error={error} message={isStale ? words.pickupChanged : undefined} />
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
