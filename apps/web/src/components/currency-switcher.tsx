'use client';

import { CURRENCIES, type CurrencyCode } from '@safeadventures/shared';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/routing';
import { cn } from '@/lib/cn';

/** Currency select. Stores the choice in the existing `sa_currency` cookie and refreshes prices. */
export function CurrencySwitcher({
  currency,
  className,
  id = 'currency',
}: {
  currency: CurrencyCode;
  className?: string;
  id?: string;
}) {
  const t = useTranslations('nav');
  const router = useRouter();
  return (
    <>
      <label className="sr-only" htmlFor={id}>
        {t('currency')}
      </label>
      <select
        id={id}
        className={cn(
          'h-11 rounded-xl border border-line bg-surface px-3 text-base font-semibold text-ink',
          className,
        )}
        value={currency}
        onChange={(event) => {
          document.cookie = `sa_currency=${event.target.value};path=/;max-age=31536000;samesite=lax`;
          router.refresh();
        }}
      >
        {CURRENCIES.map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </select>
    </>
  );
}
