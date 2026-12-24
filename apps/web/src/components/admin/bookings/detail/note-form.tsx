'use client';

import { ActionError } from '@/components/admin/ui/action-error';
import { useState, type FormEvent } from 'react';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { Button } from '@/components/ui/button';
import { Field, TextArea } from '@/components/ui/field';
import { bookingsClient } from '../bookings-client';
import { detailStrings as words } from './strings';

export function NoteForm({ orderId, onAdded }: { orderId: string; onAdded: () => void }) {
  const [text, setText] = useState('');
  const { isBusy, error, run } = useClientAction();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    const result = await run(async () => (await bookingsClient()).addNote(orderId, { text }));
    if (result?.ok) {
      setText('');
      onAdded();
    }
  }

  return (
    <form className="mt-4 space-y-3" onSubmit={(event) => void handleSubmit(event)}>
      <Field id="booking-note" label={words.noteField} hint={words.noteHint}>
        {(field) => (
          <TextArea
            {...field}
            maxLength={500}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        )}
      </Field>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          <ActionError error={error} />
        </p>
      ) : null}
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={isBusy || !text.trim()}>
          {words.addNote}
        </Button>
      </div>
    </form>
  );
}
