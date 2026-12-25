'use client';

import { useTranslations } from 'next-intl';
import { Lock } from 'lucide-react';
import { Button } from './ui/button';

/**
 * Phone pay bar: total with "N trips · VAT included" under it and the 52px Pay securely button
 * (the form's submit; there is no other button on phones). Sticky at the end of the form, so it
 * never covers the footer; it sits above the cookie banner (`--banner-h`), hides while a dialog is
 * open and the fields keep a scroll margin so a focused input is not hidden behind it.
 */
export function CheckoutPayBar({
  total,
  tripCount,
  busy,
}: {
  /** Formatted total due. */
  total: string;
  tripCount: number;
  busy: boolean;
}) {
  const t = useTranslations('checkout.bar');
  return (
    <div
      data-testid="checkout-bar"
      className="sticky z-30 -mx-5 mt-6 flex items-center justify-between gap-3 border-t border-line bg-surface px-4 py-3 shadow-[0_-8px_24px_-12px_rgba(16,42,44,0.25)] sm:-mx-10 sm:px-10 lg:hidden [[data-scroll-locked]_&]:hidden"
      style={{ bottom: 'var(--banner-h, 0px)' }}
    >
      <p className="min-w-0 leading-none">
        <span className="block whitespace-nowrap text-xl font-extrabold text-ink">{total}</span>
        <span className="mt-1.5 block text-xs text-ink-muted">
          {t('summary', { count: tripCount })}
        </span>
      </p>
      <Button type="submit" variant="primary" disabled={busy} className="h-[52px] shrink-0 px-5">
        <Lock className="h-4 w-4" aria-hidden />
        {busy ? t('working') : t('pay')}
      </Button>
    </div>
  );
}
