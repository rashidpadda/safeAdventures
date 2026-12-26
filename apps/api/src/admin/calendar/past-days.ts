import { gulfDate } from '@safeadventures/shared';
import { DomainError } from '../platform/domain-error';

/** What has happened stays as it was: days before today in the Gulf are never changed. */
export function assertNotPast(date: string): void {
  if (date < gulfDate(new Date())) throw new DomainError(409, 'PAST_DATE');
}
