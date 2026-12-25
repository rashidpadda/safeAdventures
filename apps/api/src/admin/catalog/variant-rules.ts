/** What follows from a package's fields. Pure. */
import {
  ADULTS_ONLY_MINIMUM_AGE,
  STANDARD_AGE_RULES,
  variantBasePrice,
} from '@safeadventures/shared';

/** From the English name, unique among the tour's other packages. */
export function variantSlug(name: string, taken: readonly string[]): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'option';
  for (let number = 1; ; number += 1) {
    const slug = number === 1 ? base : `${base}-${number}`;
    if (!taken.includes(slug)) return slug;
  }
}

/** A package without children starts adults later. */
export function ageRulesFor(allowChild: boolean) {
  const { adult, child, infant } = STANDARD_AGE_RULES;
  return {
    adult: { ...adult, min: allowChild ? adult.min : ADULTS_ONLY_MINIMUM_AGE },
    child: { ...child },
    infant: { ...infant },
  };
}

type Rules = Parameters<typeof variantBasePrice>[0]['priceRules'];

/** The lowest adult or vehicle price of the packages on sale; 0 when none is. */
export function fromPriceOf(onSale: readonly { priceRules: unknown[] }[]): number {
  const bases = onSale
    .map((variant) => variantBasePrice({ priceRules: variant.priceRules as Rules }))
    .filter((amountMinor) => amountMinor > 0);
  return bases.length > 0 ? Math.min(...bases) : 0;
}
