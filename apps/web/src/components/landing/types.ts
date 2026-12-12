import type { CurrencyCode } from '@safeadventures/shared';

/** Live "from" prices by product slug, in AED minor units. */
export type PriceMap = Record<string, number>;

export interface PriceProps {
  prices: PriceMap;
  currency: CurrencyCode;
}

export const productHref = (slug: string) => `/desert-safaris/${slug}`;
