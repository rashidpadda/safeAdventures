import { Injectable } from '@nestjs/common';
import type {
  CloseDaysRequest,
  CloseDaysResponse,
  ClosePreviewQuery,
} from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { ClosureRepository } from '../../commerce/closures/closure.repository';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { CalendarRepository } from './calendar.repository';
import { affectedBookings, datesBetween } from './closing-view';
import { ClosingRepository } from './closing.repository';
import { assertNotPast } from './past-days';

/** A year is as far as one closing reaches. */
const LONGEST_DAYS = 366;

@Injectable()
export class ClosingService {
  constructor(
    private readonly tours: CalendarRepository,
    private readonly closings: ClosingRepository,
    private readonly closures: ClosureRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  /** What closing would affect. Changes nothing. */
  async preview(range: ClosePreviewQuery): Promise<CloseDaysResponse> {
    // The first day is the earliest, so it speaks for the whole range.
    assertNotPast(range.from);
    const dates = this.datesOf(range);
    const productIds = await this.chosenTour(range.productId);
    const orders = await this.closings.bookingsIn(range, productIds);
    return { closedDays: dates.length, bookings: affectedBookings(orders, range, productIds) };
  }

  /** Closes the days to new bookings; existing ones are listed, not cancelled. */
  async close(request: CloseDaysRequest, staff: StaffMember): Promise<CloseDaysResponse> {
    const { reason, ...range } = request;
    const affected = await this.preview(range);
    const dates = this.datesOf(range);
    await this.transactions.run(async (session) => {
      await this.record(dates, reason, range.productId, session);
      await this.closings.stamp(dates, session, range.productId);
      await this.audit.record(
        {
          actorId: staff.id,
          action: 'availability.close',
          entity: 'availability',
          entityId: range.productId ?? 'all',
          details: { ...range, reason },
        },
        session,
      );
    });
    return affected;
  }

  private record(
    dates: string[],
    reason: string,
    productId: string | undefined,
    session: ClientSession,
  ): Promise<void> {
    if (!productId) return this.closures.closeAllTours(dates, reason, session);
    const records = dates.map((date) => ({ productId, date, isClosed: true, reason }));
    return this.closures.set(records, session);
  }

  private datesOf(range: ClosePreviewQuery): string[] {
    const dates = datesBetween(range);
    if (dates.length > LONGEST_DAYS) {
      const problem = { path: 'to', message: 'At most a year at a time' };
      throw new DomainError(400, 'VALIDATION_FAILED', [problem]);
    }
    return dates;
  }

  /** The one tour asked for, or undefined for every tour. */
  private async chosenTour(productId?: string): Promise<string[] | undefined> {
    if (!productId) return undefined;
    if (!(await this.tours.hasTour(productId))) throw new DomainError(404, 'NOT_FOUND');
    return [productId];
  }
}
