/** A promo code in words. Pure. */
import { formatMoney, type Promo } from '@safeadventures/shared';
import { promoStrings as words } from './strings.ts';

export type PromoStatus = keyof typeof words.status;

export function statusOf(
  promo: Pick<Promo, 'isActive' | 'usedCount' | 'usageLimit' | 'validFrom' | 'validTo'>,
  today: string,
): PromoStatus {
  if (!promo.isActive) return 'off';
  if (promo.usedCount >= promo.usageLimit) return 'usedUp';
  if (promo.validFrom && promo.validFrom > today) return 'scheduled';
  return promo.validTo && promo.validTo < today ? 'ended' : 'live';
}

export const discountText = (discount: Promo['discount']) =>
  discount.type === 'percent'
    ? words.percentOff(discount.percent)
    : words.amountOff(formatMoney(discount.amountMinor, 'AED', 'en'));

const dayText = (date: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));

export function validityText({ validFrom, validTo }: Pick<Promo, 'validFrom' | 'validTo'>) {
  if (validFrom && validTo) return words.range(dayText(validFrom), dayText(validTo));
  if (validFrom) return words.from(dayText(validFrom));
  return validTo ? words.until(dayText(validTo)) : words.noEnd;
}

/** The conditions a guest must meet, in one line; empty when there are none. */
export function conditionsText(promo: Promo): string {
  return [
    promo.isFirstBookingOnly ? words.firstOnly : null,
    promo.perGuestLimit === null ? null : words.perGuest(promo.perGuestLimit),
    promo.minPax > 1 ? words.minPax(promo.minPax) : null,
    promo.minSpendMinor > 0 ? words.minSpend(formatMoney(promo.minSpendMinor, 'AED', 'en')) : null,
    promo.productSlugs.length > 0 ? words.tours(promo.productSlugs.length) : null,
  ]
    .filter((part) => part !== null)
    .join(' · ');
}

export const PROMO_FILTERS = ['all', 'live', 'ended'] as const;
export type PromoFilter = (typeof PROMO_FILTERS)[number];

/** A code is over once its dates or its uses are. */
const isOver = (status: PromoStatus) => status === 'ended' || status === 'usedUp';

export function inFilter(
  promo: Parameters<typeof statusOf>[0],
  filter: PromoFilter,
  today: string,
) {
  const status = statusOf(promo, today);
  if (filter === 'all') return true;
  return filter === 'live' ? status === 'live' : isOver(status);
}

/** True when the code has ended, for the phone, which leaves those out at first. */
export const hasEnded = (promo: Parameters<typeof statusOf>[0], today: string) =>
  isOver(statusOf(promo, today));
