/** Which price boxes a package has, and what they hold. Pure. */
import { variantBasePrice, type Variant } from '@safeadventures/shared';
import { aedToMinor } from './money-text.ts';
import type { PackageForm, PaxType } from './package-form.ts';

/** The guest types with a price box: per vehicle only one, per person those the package takes. */
export function priceBoxesOf(variant: Pick<Variant, 'prices'>, form: PackageForm): PaxType[] {
  const stored = variant.prices.map((price) => price.paxType);
  if (form.kind !== 'shared' && (stored.includes('vehicle') || !stored.includes('adult'))) {
    return ['vehicle'];
  }
  return [
    'adult',
    ...(form.allowChild ? (['child'] as const) : []),
    ...(form.allowInfant ? (['infant'] as const) : []),
  ];
}

/** The shown boxes' prices in fils; an empty box sets none. Null when one cannot be read. */
export function pricesOf(form: PackageForm, boxes: readonly PaxType[]) {
  const typed = boxes.flatMap((paxType) => {
    const text = form.prices[paxType]?.trim() ?? '';
    return text ? [{ paxType, amountMinor: aedToMinor(text) }] : [];
  });
  return typed.every((price) => price.amountMinor !== null) ? (typed as Variant['prices']) : null;
}

/** The "from" price the website would show; null while a package has no adult or vehicle price. */
export function previewFromPrice(packages: readonly { variant: Variant; form: PackageForm }[]) {
  const bases = packages.map(({ variant, form }) => {
    const prices = pricesOf(form, priceBoxesOf(variant, form)) ?? [];
    return variantBasePrice({ priceRules: prices.map((price) => ({ ...price, priority: 0 })) });
  });
  return bases.length && bases.every((base) => base > 0) ? Math.min(...bases) : null;
}
