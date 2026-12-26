/** The calendar client over the API: `/v1/admin/availability`. */
import {
  AVAILABILITY_REFUSALS,
  availabilityDaySchema,
  availabilityMonthSchema,
  closeDaysResponseSchema,
  manifestSchema,
} from '@safeadventures/shared';
import { httpRequest } from '../http-request.ts';
import type { CalendarClient } from './client.ts';

const BASE = '/v1/admin/availability';

/** Only what was given: an absent tour means every tour. */
const queryOf = (values: Record<string, string | undefined>) =>
  new URLSearchParams(
    Object.entries(values).filter((entry): entry is [string, string] => Boolean(entry[1])),
  ).toString();

export const createHttpCalendarClient = (): CalendarClient => ({
  month: ({ productId, month }) =>
    httpRequest(`${BASE}?${queryOf({ productId, month })}`, availabilityMonthSchema),
  updateDay: (date, body) =>
    httpRequest(`${BASE}/${encodeURIComponent(date)}`, availabilityDaySchema, {
      method: 'PUT',
      body,
      reasons: AVAILABILITY_REFUSALS,
    }),
  previewClose: ({ productId, from, to }) =>
    httpRequest(
      `${BASE}/close-preview?${queryOf({ productId, from, to })}`,
      closeDaysResponseSchema,
      { reasons: AVAILABILITY_REFUSALS },
    ),
  closeDays: (body) =>
    httpRequest(`${BASE}/close`, closeDaysResponseSchema, {
      method: 'POST',
      body,
      reasons: AVAILABILITY_REFUSALS,
    }),
  manifest: (date) => httpRequest(`${BASE}/${encodeURIComponent(date)}/manifest`, manifestSchema),
});
