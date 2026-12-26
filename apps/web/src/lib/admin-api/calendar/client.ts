/** The calendar talks to this and never knows whether the data is sample or real. */
import type {
  AvailabilityDay,
  AvailabilityQuery,
  AvailabilityRefusal,
  closeDaysRequestSchema,
  CloseDaysResponse,
  ClosePreviewQuery,
  Manifest,
  updateDayRequestSchema,
} from '@safeadventures/shared';
import type { z } from 'zod';
import type { ClientResult } from '../client-result.ts';

export type UpdateDayInput = z.input<typeof updateDayRequestSchema>;
export type CloseDaysInput = z.input<typeof closeDaysRequestSchema>;

export interface CalendarClient {
  month(query: AvailabilityQuery): Promise<ClientResult<AvailabilityDay[]>>;
  /** Only the departures listed change. */
  updateDay(
    date: string,
    request: UpdateDayInput,
  ): Promise<ClientResult<AvailabilityDay, AvailabilityRefusal>>;
  /** What closing would affect. Changes nothing. */
  previewClose(
    query: ClosePreviewQuery,
  ): Promise<ClientResult<CloseDaysResponse, AvailabilityRefusal>>;
  /** Closes the days to new bookings; existing ones are listed, not cancelled. */
  closeDays(request: CloseDaysInput): Promise<ClientResult<CloseDaysResponse, AvailabilityRefusal>>;
  manifest(date: string): Promise<ClientResult<Manifest>>;
}
