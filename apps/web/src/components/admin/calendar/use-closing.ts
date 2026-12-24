'use client';

import { closeDaysRequestSchema, type CloseDaysResponse } from '@safeadventures/shared';
import { useState } from 'react';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { calendarClient } from './calendar-client';
import type { CloseForm } from './close-fields';

/** Two steps: see who is booked on the days, then close them. */
export function useClosing(tourId: string, start: string, onClosed: () => void) {
  const [form, setForm] = useState<CloseForm>({
    from: start,
    to: start,
    reason: '',
    isEveryTour: false,
  });
  const [wrong, setWrong] = useState<readonly string[]>([]);
  const [affected, setAffected] = useState<CloseDaysResponse['bookings'] | null>(null);
  const { isBusy, error, run, reset } = useClientAction();

  const requestOf = (isPreview: boolean) => ({
    ...(form.isEveryTour ? {} : { productId: tourId }),
    from: form.from,
    to: form.to,
    reason: form.reason,
    isPreview,
  });

  async function send(isPreview: boolean) {
    const parsed = closeDaysRequestSchema.safeParse(requestOf(isPreview));
    if (!parsed.success) {
      return setWrong(parsed.error.issues.map((issue) => String(issue.path[0])));
    }
    const result = await run(async () => (await calendarClient()).closeDays(parsed.data));
    if (!result?.ok) return;
    if (isPreview) setAffected(result.data.bookings);
    else onClosed();
  }

  return {
    form,
    wrong,
    affected,
    isBusy,
    error,
    change(patch: Partial<CloseForm>) {
      setForm((current) => ({ ...current, ...patch }));
      setWrong([]);
      reset();
    },
    back: () => setAffected(null),
    preview: () => send(true),
    close: () => send(false),
  };
}
