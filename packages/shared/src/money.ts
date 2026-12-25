import { CURRENCIES, INDICATIVE_RATES_PER_AED, VAT_RATE_BPS, type CurrencyCode } from './constants';

export function isCurrency(value: string): value is CurrencyCode {
  return (CURRENCIES as readonly string[]).includes(value);
}

/**
 * Format integer minor units without converting them through a float.
 * `trimWhole` is display only: a whole amount drops its ".00" ("AED 129"), other amounts keep
 * their decimals. Off by default, so cart, checkout and order totals keep two decimals.
 */
export function formatMoney(
  amountMinor: number,
  currency: CurrencyCode,
  locale: string,
  options: { trimWhole?: boolean } = {},
): string {
  const negative = amountMinor < 0;
  const abs = Math.abs(Math.trunc(amountMinor));
  const major = Math.trunc(abs / 100);
  const minor = abs % 100;
  const formattedMajor = new Intl.NumberFormat(locale === 'ar' ? 'ar' : 'en').format(major);
  const decimals = options.trimWhole && minor === 0 ? '' : `.${minor.toString().padStart(2, '0')}`;
  const body = `${currency} ${formattedMajor}${decimals}`;
  return negative ? `-${body}` : body;
}

export function convertFromAedMinor(amountMinorAed: number, currency: CurrencyCode): number {
  if (currency === 'AED') return Math.trunc(amountMinorAed);
  const rate = INDICATIVE_RATES_PER_AED[currency];
  return Math.round(amountMinorAed * rate);
}

/** VAT included in the amount. Returns the tax portion in minor units. */
export function extractVatMinor(inclusiveMinor: number, rateBps = VAT_RATE_BPS): number {
  if (inclusiveMinor <= 0) return 0;
  const net = Math.round((inclusiveMinor * 10000) / (10000 + rateBps));
  return inclusiveMinor - net;
}
