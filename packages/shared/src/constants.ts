import { z } from 'zod';

export const LOCALES = ['en', 'ar'] as const;
export const localeSchema = z.enum(LOCALES);
export type Locale = z.infer<typeof localeSchema>;

export const CURRENCIES = [
  'AED',
  'USD',
  'GBP',
  'EUR',
  'INR',
  'PKR',
  'AUD',
  'CAD',
  'ZAR',
  'SGD',
  'PHP',
] as const;
export const currencySchema = z.enum(CURRENCIES);
export type CurrencyCode = z.infer<typeof currencySchema>;

export const PRODUCT_TYPES = [
  'safari',
  'tour',
  'ticket',
  'cruise',
  'park',
  'transfer',
  'pass',
  'event',
  'chauffeur',
] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export const ROLES = ['customer', 'admin', 'partner'] as const;
export type Role = (typeof ROLES)[number];

export const VAT_RATE_BPS = 500;
export const HOLD_MINUTES = 15;
export const BASE_CURRENCY = 'AED' as const;

/** Indicative major units of the display currency per 1 AED. Not used for settlement. */
export const INDICATIVE_RATES_PER_AED: Record<CurrencyCode, number> = {
  AED: 1,
  USD: 0.2723,
  GBP: 0.205,
  EUR: 0.25,
  INR: 24,
  PKR: 76,
  AUD: 0.41,
  CAD: 0.38,
  ZAR: 4.7,
  SGD: 0.35,
  PHP: 16,
};

export const localizedSchema = z.object({
  en: z.string(),
  ar: z.string(),
});
export type Localized = z.infer<typeof localizedSchema>;
