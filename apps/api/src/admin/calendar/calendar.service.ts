import { Injectable } from '@nestjs/common';
import type { AvailabilityDay, AvailabilityQuery } from '@safeadventures/shared';
import { ClosureRepository } from '../../commerce/closures/closure.repository';
import { DomainError } from '../platform/domain-error';
import { CalendarRepository } from './calendar.repository';
import { datesOfMonth, monthDays } from './month-view';

@Injectable()
export class CalendarService {
  constructor(
    private readonly repository: CalendarRepository,
    private readonly closures: ClosureRepository,
  ) {}

  async month({ productId, month }: AvailabilityQuery): Promise<AvailabilityDay[]> {
    if (!(await this.repository.hasTour(productId))) throw new DomainError(404, 'NOT_FOUND');
    const dates = datesOfMonth(month);
    const range = { from: dates[0]!, to: dates.at(-1)! };
    const packages = await this.repository.packagesOf(productId);
    const ids = packages.map((entry) => String(entry._id));
    const [departures, held, closed] = await Promise.all([
      this.repository.departures(ids, range),
      this.repository.held(ids, range),
      this.closures.closedDates(productId, range),
    ]);
    return monthDays(dates, { packages, departures, held, closed });
  }
}
