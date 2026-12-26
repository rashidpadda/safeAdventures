/** A promo code as its boxes hold it, and what saving it would send. Pure. */
import {
  createPromoRequestSchema,
  updatePromoRequestSchema,
  type CreatePromoRequest,
  type Promo,
  type UpdatePromoRequest,
} from '@safeadventures/shared';
import { aedToMinor, minorToAed } from '../tours/draft/money-text.ts';
import { promoStrings } from './strings.ts';

export interface PromoForm {
  code: string;
  type: 'fixed' | 'percent';
  value: string;
  isEveryTour: boolean;
  productSlugs: string[];
  isFirstBookingOnly: boolean;
  perGuestLimit: string;
  minSpend: string;
  usageLimit: string;
  minPax: string;
  validFrom: string;
  validTo: string;
}
export type PromoBox = keyof typeof promoStrings.errors;
export type PromoErrors = Partial<Record<PromoBox, string>>;

export const emptyPromoForm = (): PromoForm => ({
  code: '',
  type: 'fixed',
  value: '',
  isEveryTour: true,
  productSlugs: [],
  isFirstBookingOnly: false,
  perGuestLimit: '1',
  minSpend: '',
  usageLimit: '',
  minPax: '1',
  validFrom: '',
  validTo: '',
});

export const promoFormOf = (promo: Promo): PromoForm => ({
  code: promo.code,
  type: promo.discount.type,
  value:
    promo.discount.type === 'percent'
      ? String(promo.discount.percent)
      : minorToAed(promo.discount.amountMinor),
  isEveryTour: promo.productSlugs.length === 0,
  productSlugs: promo.productSlugs,
  isFirstBookingOnly: promo.isFirstBookingOnly,
  perGuestLimit: promo.perGuestLimit === null ? '' : String(promo.perGuestLimit),
  minSpend: promo.minSpendMinor ? minorToAed(promo.minSpendMinor) : '',
  usageLimit: String(promo.usageLimit),
  minPax: String(promo.minPax),
  validFrom: promo.validFrom ?? '',
  validTo: promo.validTo ?? '',
});

const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : Number.NaN);

/** The stored values the boxes stand for; `null` marks an empty optional condition. */
function valuesOf(form: PromoForm) {
  const discount =
    form.type === 'percent'
      ? { type: 'percent' as const, percent: whole(form.value) }
      : { type: 'fixed' as const, amountMinor: aedToMinor(form.value) ?? Number.NaN };
  return {
    discount,
    minSpendMinor: form.minSpend.trim() ? (aedToMinor(form.minSpend) ?? Number.NaN) : 0,
    usageLimit: whole(form.usageLimit),
    perGuestLimit: form.perGuestLimit.trim() ? whole(form.perGuestLimit) : null,
    isFirstBookingOnly: form.isFirstBookingOnly,
    minPax: whole(form.minPax),
    productSlugs: form.isEveryTour ? [] : [...form.productSlugs].sort(),
    validFrom: form.validFrom || null,
    validTo: form.validTo || null,
  };
}

const BOX_OF: Record<string, PromoBox> = { discount: 'value', minSpendMinor: 'minSpend' };

function errorsOf(form: PromoForm, issues: readonly { path: (string | number)[] }[]): PromoErrors {
  const boxes = issues.map(({ path }) => BOX_OF[String(path[0])] ?? (String(path[0]) as PromoBox));
  // An empty list means every tour to the contract, so choosing none is caught here.
  if (!form.isEveryTour && form.productSlugs.length === 0) boxes.push('tours');
  // The contract skips this comparison while another box is wrong.
  if (form.validFrom && form.validTo && form.validFrom > form.validTo) boxes.push('validTo');
  return Object.fromEntries(boxes.map((box) => [box, promoStrings.errors[box]]));
}

export function newPromoOf(form: PromoForm) {
  const values = Object.fromEntries(
    Object.entries(valuesOf(form)).filter(
      ([key, value]) => value !== null || key === 'perGuestLimit',
    ),
  );
  const result = createPromoRequestSchema.safeParse({
    ...values,
    code: form.code.trim().toUpperCase(),
  });
  const errors = errorsOf(form, result.success ? [] : result.error.issues);
  const isFine = result.success && Object.keys(errors).length === 0;
  return { request: isFine ? (result.data as CreatePromoRequest) : null, errors };
}

/** What changed from the stored code; null when nothing did. */
export function promoChangeOf(promo: Promo, form: PromoForm) {
  const before = valuesOf(promoFormOf(promo));
  const after = valuesOf(form);
  const changed = Object.fromEntries(
    Object.entries(after).filter(
      ([key, value]) =>
        JSON.stringify(value) !== JSON.stringify(before[key as keyof typeof before]),
    ),
  );
  if (Object.keys(changed).length === 0 && !errorsOf(form, []).tours) return null;
  // The whole form is judged, so that dates are compared even when one of them changed.
  const judged = updatePromoRequestSchema.safeParse({ ...after, updatedAt: promo.updatedAt });
  return {
    request: { updatedAt: promo.updatedAt, ...changed } as UpdatePromoRequest,
    errors: { ...errorsOf(form, judged.success ? [] : judged.error.issues) },
  };
}
