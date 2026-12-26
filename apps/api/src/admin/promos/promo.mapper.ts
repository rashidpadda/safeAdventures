import type { CreatePromoRequest, Promo, UpdatePromoRequest } from '@safeadventures/shared';
import type { PromoWrite, StoredPromoRecord } from './promo.repository';

/** The token of a row (ADR 7); rows never saved since timestamps came use their creation time. */
export const versionOf = (stored: StoredPromoRecord): string =>
  (stored.updatedAt ?? stored._id.getTimestamp()).toISOString();

const discountOf = ({ type, value }: StoredPromoRecord): Promo['discount'] =>
  type === 'percent' ? { type: 'percent', percent: value } : { type: 'fixed', amountMinor: value };

export function toPromo(stored: StoredPromoRecord): Promo {
  return {
    id: String(stored._id),
    code: stored.code,
    discount: discountOf(stored),
    minSpendMinor: stored.minSpendMinor ?? 0,
    usageLimit: stored.usageLimit,
    usedCount: stored.usedCount ?? 0,
    perGuestLimit: stored.perGuestLimit ?? null,
    isFirstBookingOnly: stored.isFirstBookingOnly ?? false,
    minPax: stored.minPax ?? 1,
    productSlugs: stored.productSlugs ?? [],
    ...(stored.validFrom && { validFrom: stored.validFrom }),
    ...(stored.validTo && { validTo: stored.validTo }),
    isActive: stored.isActive ?? true,
    updatedAt: versionOf(stored),
  };
}

const storedDiscount = (discount: Promo['discount']) =>
  discount.type === 'percent'
    ? { type: 'percent', value: discount.percent }
    : { type: 'fixed', value: discount.amountMinor };

export function newRecordOf({ discount, ...rules }: CreatePromoRequest) {
  return { ...rules, ...storedDiscount(discount) };
}

/** Only what was sent; an emptied date is removed. */
export function writeOf({
  updatedAt: _read,
  discount,
  validFrom,
  validTo,
  ...rest
}: UpdatePromoRequest): PromoWrite {
  const dates = Object.entries({ validFrom, validTo });
  return {
    set: {
      ...rest,
      ...(discount && storedDiscount(discount)),
      ...Object.fromEntries(dates.filter(([, value]) => typeof value === 'string')),
    },
    unset: dates.flatMap(([key, value]) =>
      value === null ? [key as PromoWrite['unset'][number]] : [],
    ),
  };
}
