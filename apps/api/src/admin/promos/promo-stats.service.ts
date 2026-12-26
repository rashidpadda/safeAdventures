import { Injectable } from '@nestjs/common';
import { gulfDate, type PromoStats } from '@safeadventures/shared';
import { DomainError } from '../platform/domain-error';
import { EARNING, promoFigures } from './promo-figures';
import { PromoStatsRepository } from './promo-stats.repository';

/** Above this the period is refused: a silently short figure would be read as complete. */
const MAX_ORDERS = 10_000;
const DAY_MS = 24 * 60 * 60_000;

@Injectable()
export class PromoStatsService {
  constructor(private readonly repository: PromoStatsRepository) {}

  /** The last `days` days in the Gulf, today included. */
  async stats(days: number): Promise<PromoStats> {
    const today = Date.parse(`${gulfDate(new Date())}T00:00:00+04:00`);
    const since = new Date(today - (days - 1) * DAY_MS);
    const orders = await this.repository.ordersSince(since, EARNING, MAX_ORDERS + 1);
    if (orders.length > MAX_ORDERS) throw new DomainError(422, 'RANGE_TOO_LARGE');
    const withCode = orders.filter((order) => order.promoCode).map((order) => String(order._id));
    return promoFigures(orders, await this.repository.paymentsOf(withCode));
  }
}
