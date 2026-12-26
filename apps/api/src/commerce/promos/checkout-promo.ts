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
import { PromoUseRepository, type StoredPromo } from './promo-use.repository';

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
    if (problem === 'below_card_minimum') throw new DomainError(409, 'PROMO_BELOW_MINIMUM');
    if (problem || !(await this.uses.take(promo.code, session))) {
      throw new DomainError(409, 'PROMO_UNAVAILABLE');
    }
    return { discountMinor: promoDiscountMinor(promo, lines), code: promo.code };
  }

  /**
   * The use of an order about to be confirmed: one given back is taken again. A late payment is
   * honoured at its price even if others have had every use since; the order then says so.
   * Orders from before reservations count if a use is left.
   */
  async confirm(
    order: { id: string; promoCode?: string; promoUse?: 'held' | 'released' },
    session: ClientSession,
  ): Promise<void> {
    if (!order.promoCode || order.promoUse === 'held') return;
    const isTaken = await this.uses.take(order.promoCode, session);
    if (!isTaken && order.promoUse !== 'released') return;
    if (!isTaken) {
      await this.uses.takeBeyondLimit(order.promoCode, session);
      const note = `Paid late: ${order.promoCode} was honoured beyond its usage limit.`;
      await this.uses.addNote(order.id, note, session);
    }
    await this.uses.markHeld(order.id, session);
  }

  /** Whether a cart may carry the code at all. */
  async isUsable(code: string, cartId: string): Promise<boolean> {
    const promo = await this.uses.find(code);
    return promo !== null && (await this.problemFor(promo, cartId, [])) === null;
  }

  /** What a cart shows: the discount its checkout would give, the guest still unknown. */
  async preview(code: string | undefined, cartId: string, lines: PromoLine[]) {
    const promo = code ? await this.uses.find(code) : null;
    const problem = promo && (await this.problemFor(promo, cartId, lines));
    return {
      discountMinor: promo && !problem ? promoDiscountMinor(promo, lines) : 0,
      /** The one problem a cart is told about: the others only leave the price as it was. */
      isBelowMinimum: problem === 'below_card_minimum',
    };
  }

  /** A use held by this cart's own checkout is not one it has lost: the next checkout frees it. */
  private async problemFor(
    promo: StoredPromo,
    cartId: string,
    lines: PromoLine[],
  ): Promise<PromoProblem | null> {
    const isOwn = await this.uses.isHeldBy(cartId, promo.code);
    const judged = isOwn ? { ...promo, usedCount: promo.usedCount - 1 } : promo;
    const today = gulfDate(new Date());
    return lines.length === 0 ? codeProblem(judged, today) : promoProblem(judged, { today, lines });
  }
}
