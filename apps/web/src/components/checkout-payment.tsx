'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { CheckboxField, RadioCard } from './ui/field';
import { SectionCard } from './checkout-sections';

export type PaymentProvider = 'stripe' | 'pay_on_arrival' | 'dev' | 'free';

/** Card brands shown as plain text chips, only for the hosted card payment. */
const CARD_BRANDS = ['Visa', 'Mastercard', 'Apple Pay', 'Google Pay'] as const;

/**
 * 4: payment. The API runs one payment mode at a time, so exactly one option is shown, already
 * selected: card on a secure hosted page, a test payment, pay on the day (only when the API
 * says so), or nothing to pay when the total is zero. Card details are never collected here. Below it: the terms checkbox, whose two links
 * open the booking terms and the cancellation policy.
 */
export function PaymentSection({
  provider,
  terms,
  onTermsChange,
  termsError,
}: {
  provider: PaymentProvider;
  terms: boolean;
  onTermsChange: (value: boolean) => void;
  termsError?: string | null;
}) {
  const t = useTranslations('checkout.payment');
  const s = useTranslations('checkout.sections');
  const option = {
    stripe: { title: t('cardTitle'), text: t('cardText') },
    dev: { title: t('devTitle'), text: t('devText') },
    pay_on_arrival: { title: t('arrivalTitle'), text: t('arrivalText') },
    free: { title: t('freeTitle'), text: t('freeText') },
  }[provider];
  return (
    <SectionCard number={4} title={s('paymentTitle')} subtitle={s('paymentSub')}>
      <RadioCard
        selected
        title={option.title}
        description={option.text}
        aside={
          provider === 'stripe' ? (
            <ul
              className="hidden shrink-0 flex-wrap justify-end gap-1.5 sm:flex"
              aria-label={t('brands')}
            >
              {CARD_BRANDS.map((brand) => (
                <li
                  key={brand}
                  className="rounded-md bg-surface px-2 py-1 text-[11px] font-bold text-ink shadow-[0_0_0_1px_var(--line-strong)]"
                >
                  {brand}
                </li>
              ))}
            </ul>
          ) : null
        }
      />
      <CheckboxField
        id="checkout-terms"
        name="terms"
        className="mt-5"
        checked={terms}
        onChange={(event) => onTermsChange(event.target.checked)}
        error={termsError}
        label={t.rich('terms', {
          terms: (chunks) => (
            <Link href="/legal/terms" className="py-3.5 font-semibold underline">
              {chunks}
            </Link>
          ),
          cancellation: (chunks) => (
            <Link href="/legal/cancellation" className="py-3.5 font-semibold underline">
              {chunks}
            </Link>
          ),
        })}
      />
    </SectionCard>
  );
}
