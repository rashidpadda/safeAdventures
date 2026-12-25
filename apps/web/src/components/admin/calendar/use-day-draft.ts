'use client';

import type { AvailabilityDay, CloseDaysResponse } from '@safeadventures/shared';
import { useState } from 'react';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { calendarClient } from './calendar-client';
import { dayChangeOf, departureKey, type DayEdits, type SeatBox } from './day-change';
import { calendarStrings as words } from './strings';

/** The unsaved changes of one day. Mounted per day, so nothing carries over to another. */
export function useDayDraft(tourId: string, day: AvailabilityDay, onSaved: () => void) {
  const [edits, setEdits] = useState<DayEdits>({});
  const [wrong, setWrong] = useState<readonly string[]>([]);
  const [refusal, setRefusal] = useState<string | null>(null);
  const { isBusy, error, run, reset } = useClientAction();

  // Closing is asked about first: who is booked, or null when nothing is being asked.
  const [affected, setAffected] = useState<CloseDaysResponse['bookings'] | null>(null);

  function change(patch: DayEdits) {
    // The boxes stay enabled while saving, so focus is not lost; typing is just not taken.
    if (isBusy) return;
    setEdits((current) => ({ ...current, ...patch }));
    setWrong([]);
    setRefusal(null);
    reset();
  }

  async function save(isConfirmed = false) {
    setAffected(null);
    const planned = dayChangeOf(tourId, day, edits);
    if (!planned) return setEdits({});
    setWrong(planned.wrong);
    if (planned.wrong.length > 0) return;
    setRefusal(null);
    if (planned.request.isClosed && !isConfirmed) {
      const range = { productId: tourId, from: day.date, to: day.date };
      const preview = await run(async () => (await calendarClient()).previewClose(range));
      if (preview?.ok) setAffected(preview.data.bookings);
      return;
    }
    const result = await run(async () =>
      (await calendarClient()).updateDay(day.date, planned.request),
    );
    if (result?.ok) {
      setEdits({});
      onSaved();
    } else if (result?.error === 'refused' && result.reason) {
      setRefusal(words.refusals[result.reason]);
    }
  }

  type Slot = AvailabilityDay['slots'][number];
  return {
    isDirty: dayChangeOf(tourId, day, edits) !== null,
    isClosed: edits.isClosed ?? day.isClosed,
    note: edits.note ?? day.note ?? '',
    boxOf: (slot: Slot, box: SeatBox) =>
      edits.seats?.[departureKey(slot)]?.[box] ?? String(slot[box]),
    isWrong: (slot: Slot, box: SeatBox) => wrong.includes(`${departureKey(slot)}|${box}`),
    setBox: (slot: Slot, box: SeatBox, text: string) => {
      const key = departureKey(slot);
      change({ seats: { ...edits.seats, [key]: { ...edits.seats?.[key], [box]: text } } });
    },
    setClosed: (isClosed: boolean) => change({ isClosed }),
    setNote: (note: string) => change({ note }),
    hasWrong: wrong.length > 0,
    refusal,
    error,
    isBusy,
    affected,
    cancelClosing: () => setAffected(null),
    save,
  };
}

export type DayDraft = ReturnType<typeof useDayDraft>;
