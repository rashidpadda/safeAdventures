import { convertFromAedMinor, formatMoney, type CurrencyCode } from '@safeadventures/shared';

export function Price({
  amountMinor,
  currency,
  locale,
  className,
}: {
  amountMinor: number;
  currency: CurrencyCode;
  locale: string;
  className?: string;
}) {
  const display = convertFromAedMinor(amountMinor, currency);
  return <span className={className}>{formatMoney(display, currency, locale)}</span>;
}
