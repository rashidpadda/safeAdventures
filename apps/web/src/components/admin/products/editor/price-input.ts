/** Prices are typed in AED and stored in whole minor units. */
export const toPriceInput = (amountMinor: number) => (amountMinor / 100).toFixed(2);
export const fromPriceInput = (value: string) => Math.round(Number(value || 0) * 100);
