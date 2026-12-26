'use client';

import {
  closeDaysRequestSchema,
  type AvailabilityRefusal,
  type CloseDaysResponse,
} from '@safeadventures/shared';
import { useState } from 'react';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { calendarClient } from './calendar-client';
import type { CloseForm } from './close-fields';

const DAY = 24 * 60 * 60 * 1000;
/** As far as one closing reaches: a year, both ends included. */
const isTooLong = ({ from, to }: { from: string; to: string }) =>
  (Date.parse(to) - Date.parse(from)) / DAY >= 366;

/** Three steps: see who is booked on the days, close them, read who to contact. */
export function useClosing(tourId: string, start: string, today: string) {
  const [form, setForm] = useState<CloseForm>({
    from: start,
    to: start,
    reason: '',
    isEveryTour: false,
  });
  const [wrong, setWrong] = useState<readonly string[]>([]);
  const [affected, setAffected] = useState<CloseDaysResponse['bookings'] | null>(null);
  const [refusal, setRefusal] = useState<AvailabilityRefusal | null>(null);
  const [closed, setClosed] = useState<CloseDaysResponse | null>(null);
  const { isBusy, error, run, reset } = useClientAction();

  /** The request as the contract takes it, or null with the wrong boxes marked. */
  function requestOf() {
    const parsed = closeDaysRequestSchema.safeParse({
      ...(form.isEveryTour ? {} : { productId: tourId }),
      from: form.from,
      to: form.to,
      reason: form.reason,
    });
    if (form.from && form.from < today) {
      setWrong(['past']);
      return null;
    }
    if (parsed.success && !isTooLong(parsed.data)) return parsed.data;
    setWrong(
      parsed.success ? ['tooLong'] : parsed.error.issues.map((issue) => String(issue.path[0])),
    );
    return null;
  }

  async function preview() {
    const request = requestOf();
    if (!request) return;
    const { productId, from, to } = request;
    const result = await run(async () =>
      (await calendarClient()).previewClose({ productId, from, to }),
    );
    setRefusal(result?.ok === false && result.error === 'refused' ? (result.reason ?? null) : null);
    if (result?.ok) setAffected(result.data.bookings);
  }

  async function close() {
    const request = requestOf();
    if (!request) return;
    const result = await run(async () => (await calendarClient()).closeDays(request));
    // The list of the closing itself: bookings may have come in since the preview.
    setRefusal(result?.ok === false && result.error === 'refused' ? (result.reason ?? null) : null);
    if (result?.ok) setClosed(result.data);
  }

  return {
    form,
    wrong,
    affected,
    isBusy,
    error,
    refusal,
    change(patch: Partial<CloseForm>) {
      setForm((current) => ({ ...current, ...patch }));
      setWrong([]);
      reset();
    },
    back: () => setAffected(null),
    closed,
    preview,
    close,
  };
}
