'use client';

import { VAT_RATE_BPS, formatMoney } from '@safeadventures/shared';
import { ArrowRight, Tag } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { Button } from './ui/button';

export interface SummaryTotals {
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  totalMinor: number;
}

/**
 * Order summary: promo code (applied, empty and invalid states), subtotal, discount, total due with
 * the VAT included, and optionally the Go to checkout button. Presentational: the owner does the
 * promo requests and passes the result. Reused by checkout and confirmation (no `checkout`
 * prop, no `onPromo*`). Amounts keep two decimals.
 */
export function OrderSummary({
  totals,
  promoCode,
  promoInvalid = false,
  promoBusy = false,
  onApplyPromo,
  onRemovePromo,
  checkout,
  className,
}: {
  totals: SummaryTotals;
  promoCode: string | null;
  /** The last code the visitor tried was refused. */
  promoInvalid?: boolean;
  promoBusy?: boolean;
  /** Omit to hide the promo block (confirmation). */
  onApplyPromo?: (code: string) => void;
  onRemovePromo?: () => void;
  /** Go to checkout button; `desktopOnly` hides it below lg (phones have the sticky bar). */
  checkout?: { href: string; desktopOnly?: boolean };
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
      <h2 className="text-xl font-extrabold text-ink">{t('title')}</h2>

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
              <p className="mt-2 text-sm font-medium text-success">
                {totals.discountMinor > 0
                  ? t('applied', { code: promoCode, amount: money(totals.discountMinor) })
                  : t('appliedNoDiscount', { code: promoCode })}
              </p>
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
                  aria-invalid={promoInvalid}
                  aria-describedby={promoInvalid ? 'promo-error' : undefined}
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
              {promoInvalid ? (
                <p id="promo-error" role="alert" className="mt-2 text-sm font-medium text-danger">
                  {t('invalid')}
                </p>
              ) : null}
            </form>
          )}
        </div>
      ) : null}

      <dl className="mt-[18px] grid gap-2.5 text-[15px] text-ink">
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
