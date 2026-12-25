import { convertFromAedMinor, formatMoney, type CurrencyCode } from '@safeadventures/shared';

export function Price({
  amountMinor,
  currency,
  locale,
  className,
  trim = false,
}: {
  amountMinor: number;
  currency: CurrencyCode;
  locale: string;
  className?: string;
  /** Display only: whole amounts show without ".00". Off for cart, checkout and order totals. */
  trim?: boolean;
}) {
  const display = convertFromAedMinor(amountMinor, currency);
  return (
    <span className={className}>{formatMoney(display, currency, locale, { trimWhole: trim })}</span>
  );
}
