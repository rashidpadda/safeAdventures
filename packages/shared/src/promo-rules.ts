/** Whether a code can be used on these trips, and what it takes off. Pure. */
import { discountFor, type PromoDef } from './pricing';

export interface PromoRules extends PromoDef {
  usageLimit: number;
  usedCount: number;
  validFrom?: string;
  validTo?: string;
  /** Switched off when false; codes stored before this are on. */
  isActive?: boolean;
  perGuestLimit?: number | null;
  isFirstBookingOnly?: boolean;
  minPax?: number;
  /** Empty or absent means every tour. */
  productSlugs?: readonly string[];
}

/** One trip of a cart. `guests` are those who take a seat. */
export interface PromoLine {
  productSlug: string;
  subtotalMinor: number;
  guests: number;
}

/** What the guest has booked before; known only once their email is. */
export interface PromoGuest {
  bookings: number;
  /** Of this code. */
  uses: number;
}

export type PromoProblem =
  | 'inactive'
  | 'not_started'
  | 'expired'
  | 'used_up'
  | 'wrong_tour'
  | 'min_spend'
  | 'min_pax'
  | 'not_first_booking'
  | 'per_guest'
  | 'below_card_minimum';

/** The smallest card charge Stripe takes in AED. Nothing at all needs no card. */
export const CARD_MINIMUM_MINOR = 200;

export interface PromoContext {
  /** The Gulf day of booking. */
  today: string;
  lines: readonly PromoLine[];
  guest?: PromoGuest;
}

function eligible(promo: PromoRules, lines: readonly PromoLine[]) {
  const tours = promo.productSlugs ?? [];
  const chosen = lines.filter((line) => tours.length === 0 || tours.includes(line.productSlug));
  return {
    count: chosen.length,
    subtotalMinor: chosen.reduce((sum, line) => sum + line.subtotalMinor, 0),
    guests: chosen.reduce((sum, line) => sum + line.guests, 0),
  };
}

/** What is wrong with the code itself, whatever is in the cart. */
export function codeProblem(promo: PromoRules, today: string): PromoProblem | null {
  if (promo.isActive === false) return 'inactive';
  if (promo.validFrom && today < promo.validFrom) return 'not_started';
  if (promo.validTo && today > promo.validTo) return 'expired';
  return promo.usedCount >= promo.usageLimit ? 'used_up' : null;
}

function guestProblem(promo: PromoRules, guest: PromoGuest | undefined): PromoProblem | null {
  if (!guest) return null;
  if (promo.isFirstBookingOnly && guest.bookings > 0) return 'not_first_booking';
  return promo.perGuestLimit && guest.uses >= promo.perGuestLimit ? 'per_guest' : null;
}

export function promoProblem(
  promo: PromoRules,
  { today, lines, guest }: PromoContext,
): PromoProblem | null {
  const problem = codeProblem(promo, today);
  if (problem) return problem;
  const chosen = eligible(promo, lines);
  if (chosen.count === 0) return 'wrong_tour';
  if (chosen.subtotalMinor < (promo.minSpendMinor ?? 0)) return 'min_spend';
  if (chosen.guests < (promo.minPax ?? 1)) return 'min_pax';
  return guestProblem(promo, guest) ?? totalProblem(promo, lines);
}

/** The whole cart is what gets charged, trips the code is not for included. */
function totalProblem(promo: PromoRules, lines: readonly PromoLine[]): PromoProblem | null {
  const subtotalMinor = lines.reduce((sum, line) => sum + line.subtotalMinor, 0);
  const totalMinor = subtotalMinor - promoDiscountMinor(promo, lines);
  return totalMinor > 0 && totalMinor < CARD_MINIMUM_MINOR ? 'below_card_minimum' : null;
}

/** What comes off the trips the code is for. Call `promoProblem` first. */
export function promoDiscountMinor(promo: PromoRules, lines: readonly PromoLine[]): number {
  return discountFor(eligible(promo, lines).subtotalMinor, promo);
}
