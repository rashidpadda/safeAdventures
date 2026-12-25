/** What was typed over a day, and what saving it sends. Pure. */
import type { AvailabilityDay } from '@safeadventures/shared';
import type { UpdateDayInput } from '../../../lib/admin-api/calendar/client.ts';

export const SEAT_BOXES = ['capacity', 'partnerHold'] as const;
export type SeatBox = (typeof SEAT_BOXES)[number];

export interface DayEdits {
  /** Typed seat boxes by departure (see `departureKey`). */
  seats?: Record<string, Partial<Record<SeatBox, string>>>;
  isClosed?: boolean;
  note?: string;
}

export const departureKey = (departure: { variantId: string; slot: string }) =>
  `${departure.variantId}|${departure.slot}`;

const WHOLE = /^\d{1,4}$/;

/** Null when nothing differs. `wrong` names boxes as `departure|box`. */
export function dayChangeOf(productId: string, day: AvailabilityDay, edits: DayEdits) {
  const wrong: string[] = [];
  const slots = day.slots.flatMap((slot) => {
    const typed = edits.seats?.[departureKey(slot)] ?? {};
    const changed: Partial<Record<SeatBox, number>> = {};
    for (const box of SEAT_BOXES) {
      const text = typed[box]?.trim();
      if (text === undefined) continue;
      if (!WHOLE.test(text)) wrong.push(`${departureKey(slot)}|${box}`);
      else if (Number(text) !== slot[box]) changed[box] = Number(text);
    }
    const { variantId, slot: time } = slot;
    return Object.keys(changed).length ? [{ variantId, slot: time, ...changed }] : [];
  });

  const request: UpdateDayInput = { productId };
  if (edits.isClosed !== undefined && edits.isClosed !== day.isClosed) {
    request.isClosed = edits.isClosed;
  }
  const note = edits.note?.trim();
  if (note !== undefined && note !== (day.note ?? '')) request.note = note || null;
  if (slots.length > 0) request.slots = slots;
  const isChange = Object.keys(request).length > 1 || wrong.length > 0;
  return isChange ? { request, wrong } : null;
}
