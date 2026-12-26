'use client';

import { VAT_RATE_BPS, formatMoney } from '@safeadventures/shared';
import { ArrowRight, Tag } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Link } from '@/i18n/routing';
import { ExperiencePhoto } from './experience-photo';
import { cn } from '@/lib/cn';
import { Button } from './ui/button';

/** A trip in the "Your trips" variant (checkout). */
export interface SummaryTrip {
  id: string;
  title: string;
  /** Photo key. */
  image: string | null;
  /** Date and guests, already formatted. */
  meta: string;
  totalMinor: number;
}

export interface SummaryTotals {
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  totalMinor: number;
}

export type PromoRefusal = 'invalid' | 'belowMinimum';

/**
 * Order summary: promo code (applied, empty and invalid states), subtotal, discount, total due with
 * the VAT included, and optionally the Go to checkout button. Presentational: the owner does the
 * promo requests and passes the result. Reused by checkout and confirmation (no `checkout`
 * prop, no `onPromo*`). Amounts keep two decimals.
 */
export function OrderSummary({
  totals,
  promoCode,
  promoRefusal = null,
  isPromoBelowMinimum = false,
  promoBusy = false,
  onApplyPromo,
  onRemovePromo,
  checkout,
  trips,
  editHref,
  className,
}: {
  totals: SummaryTotals;
  promoCode: string | null;
  /** The last code the visitor tried was refused. */
  /** Why the last code typed was not taken. */
  promoRefusal?: PromoRefusal | null;
  isPromoBelowMinimum?: boolean;
  promoBusy?: boolean;
  /** Omit to hide the promo block (confirmation). */
  onApplyPromo?: (code: string) => void;
  onRemovePromo?: () => void;
  /** Go to checkout button; `desktopOnly` hides it below lg (phones have the sticky bar). */
  checkout?: { href: string; desktopOnly?: boolean };
  /** "Your trips" variant: lists the trips with an Edit cart link above the totals. */
  trips?: readonly SummaryTrip[];
  editHref?: string;
  className?: string;
}) {
  const t = useTranslations('cart.summary');
  const locale = useLocale();
  const [code, setCode] = useState('');
  const money = (minor: number) => formatMoney(minor, 'AED', locale);
  const field =
    'h-12 min-w-0 flex-1 rounded-xl bg-surface px-3.5 text-[15px] text-ink shadow-[0_0_0_1.5px_var(--line-strong)]';

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = code.trim();
    if (value) onApplyPromo?.(value);
  }

  return (
    <div
      className={cn(
        'rounded-2xl bg-surface p-5 shadow-card ring-1 ring-line lg:p-[26px]',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-ink">{trips ? t('tripsTitle') : t('title')}</h2>
        {trips && editHref ? (
          <Link
            href={editHref}
            className="inline-flex min-h-11 items-center text-sm font-bold text-terracotta-deep hover:underline"
          >
            {t('editCart')}
          </Link>
        ) : null}
      </div>
      {trips ? (
        <ul className="mt-3 grid gap-3.5">
          {trips.map((trip) => (
            <li key={trip.id} className="flex gap-3">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-ink">
                {trip.image ? <ExperiencePhoto kind={trip.image} title="" sizes="56px" /> : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold leading-snug text-ink">{trip.title}</p>
                <p className="mt-0.5 text-[13px] leading-snug text-ink-muted">{trip.meta}</p>
              </div>
              <p className="whitespace-nowrap text-[15px] font-bold text-ink">
                {money(trip.totalMinor)}
              </p>
            </li>
          ))}
        </ul>
      ) : null}

      {onApplyPromo ? (
        <div className="mt-[18px]">
          {promoCode ? (
            <>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-muted rtl:tracking-normal">
                {t('promo')}
              </p>
              <div className="mt-1.5 flex gap-2">
                <p className={cn(field, 'flex items-center gap-2 font-semibold')}>
                  <Tag className="h-4 w-4 shrink-0 text-success" aria-hidden />
                  <span dir="ltr">{promoCode}</span>
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-12"
                  onClick={onRemovePromo}
                  disabled={promoBusy}
                >
                  {t('removePromo')}
                </Button>
              </div>
              {isPromoBelowMinimum ? (
                <p role="alert" className="mt-2 text-sm font-medium text-danger">
                  {t('belowMinimum')}
                </p>
              ) : (
                <p className="mt-2 text-sm font-medium text-success">
                  {totals.discountMinor > 0
                    ? t('applied', { code: promoCode, amount: money(totals.discountMinor) })
                    : t('appliedNoDiscount', { code: promoCode })}
                </p>
              )}
            </>
          ) : (
            <form onSubmit={submit}>
              <label
                htmlFor="promo"
                className="text-xs font-bold uppercase tracking-[0.08em] text-ink-muted rtl:tracking-normal"
              >
                {t('promo')}
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="promo"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  autoComplete="off"
                  aria-invalid={promoRefusal !== null}
                  aria-describedby={promoRefusal ? 'promo-error' : undefined}
                  className={field}
                />
                <Button
                  type="submit"
                  variant="dark"
                  size="sm"
                  className="h-12"
                  disabled={promoBusy || !code.trim()}
                >
                  {t('apply')}
                </Button>
              </div>
              {promoRefusal ? (
                <p id="promo-error" role="alert" className="mt-2 text-sm font-medium text-danger">
                  {t(promoRefusal)}
                </p>
              ) : null}
            </form>
          )}
        </div>
      ) : null}

      <dl
        className={cn(
          'grid gap-2.5 text-[15px] text-ink',
          trips ? 'mt-4 border-t border-line pt-4' : 'mt-[18px]',
        )}
      >
        <div className="flex justify-between gap-3">
          <dt>{t('subtotal')}</dt>
          <dd className="font-bold">{money(totals.subtotalMinor)}</dd>
        </div>
        {totals.discountMinor > 0 ? (
          <div className="flex justify-between gap-3">
            <dt>{promoCode ? t('promoLine', { code: promoCode }) : t('discount')}</dt>
            <dd className="font-bold text-success">
              <span dir="ltr">− {money(totals.discountMinor)}</span>
            </dd>
          </div>
        ) : null}
      </dl>

      <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-4">
        <div>
          <p className="text-base font-bold text-ink">{t('totalDue')}</p>
          <p className="mt-1.5 text-[13px] text-ink-muted">
            {t('vat', { percent: VAT_RATE_BPS / 100, amount: money(totals.taxMinor) })}
          </p>
        </div>
        <p className="whitespace-nowrap text-[28px] font-extrabold leading-none tracking-[-0.02em] text-ink">
          {money(totals.totalMinor)}
        </p>
      </div>

      {checkout ? (
        <div className={cn(checkout.desktopOnly && 'hidden lg:block')}>
          <Button asChild variant="primary" className="mt-5 h-[54px] w-full text-base">
            <Link href={checkout.href}>
              {t('checkout')}
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
            </Link>
          </Button>
          <p className="mt-3 text-center text-[13px] text-ink-muted">{t('charged')}</p>
        </div>
      ) : null}
    </div>
  );
}
