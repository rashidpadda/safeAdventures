import { Injectable } from '@nestjs/common';
import {
  codeProblem,
  gulfDate,
  promoDiscountMinor,
  promoProblem,
  type PromoLine,
  type PromoProblem,
} from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { DomainError } from '../../admin/platform/domain-error';
import { PromoUseRepository } from './promo-use.repository';

/** The cart does not qualify: it showed no discount, and is charged none. */
const NOTHING_OFF: PromoProblem[] = ['wrong_tour', 'min_spend', 'min_pax'];

export interface AppliedPromo {
  discountMinor: number;
  /** Set when a use was reserved. */
  code?: string;
}

/** The discount of one checkout, with its use reserved in the checkout's transaction. */
@Injectable()
export class CheckoutPromo {
  constructor(private readonly uses: PromoUseRepository) {}

  /**
   * Refuses (409) a code that can no longer be used, rather than charging more than the cart
   * showed.
   */
  async reserve(
    { code, lines, customerKey }: { code?: string; lines: PromoLine[]; customerKey: string },
    session: ClientSession,
  ): Promise<AppliedPromo> {
    const promo = code ? await this.uses.find(code, session) : null;
    if (!promo) return { discountMinor: 0 };
    const guest = await this.uses.guestHistory(customerKey, promo.code, session);
    const problem = promoProblem(promo, { today: gulfDate(new Date()), lines, guest });
    if (problem && NOTHING_OFF.includes(problem)) return { discountMinor: 0 };
    if (problem || !(await this.uses.take(promo.code, session))) {
      throw new DomainError(409, 'PROMO_UNAVAILABLE');
    }
    return { discountMinor: promoDiscountMinor(promo, lines), code: promo.code };
  }

  /**
   * The use of an order about to be confirmed. One given back is taken again, or the order cannot
   * be booked at its price (false). Orders from before reservations count if a use is left.
   */
  async confirm(
    order: { id: string; promoCode?: string; promoUse?: 'held' | 'released' },
    session: ClientSession,
  ): Promise<boolean> {
    if (!order.promoCode || order.promoUse === 'held') return true;
    const isTaken = await this.uses.take(order.promoCode, session);
    if (isTaken) await this.uses.markHeld(order.id, session);
    return isTaken || order.promoUse !== 'released';
  }

  /** Whether the code still stands for itself, whatever is in the cart. */
  isUsable(promo: Parameters<typeof codeProblem>[0]): boolean {
    return codeProblem(promo, gulfDate(new Date())) === null;
  }
}
