'use client';

import type { AvailabilityDay } from '@safeadventures/shared';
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

  function change(patch: DayEdits) {
    setEdits((current) => ({ ...current, ...patch }));
    setWrong([]);
    setRefusal(null);
    reset();
  }

  async function save() {
    const planned = dayChangeOf(tourId, day, edits);
    if (!planned) return setEdits({});
    setWrong(planned.wrong);
    if (planned.wrong.length > 0) return;
    setRefusal(null);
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
    save,
  };
}

export type DayDraft = ReturnType<typeof useDayDraft>;
