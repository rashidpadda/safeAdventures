/** What follows from a package's fields. Pure. */
import {
  ADULTS_ONLY_MINIMUM_AGE,
  hasEveryPrice,
  mergePrices,
  STANDARD_AGE_RULES,
  variantBasePrice,
  type UpdateVariantRequest,
} from '@safeadventures/shared';
import { withoutOrphans } from '../../catalog/orphan-rules';
import { DomainError } from '../platform/domain-error';
import type { StoredPackage } from './variant.repository';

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

type BasePrice = Parameters<typeof mergePrices>[0][number];

const refuse = (path: string, message: string) =>
  new DomainError(400, 'VALIDATION_FAILED', [{ path, message }]);

/** The stored package after a change, judged as a whole. */
export function changedPackage(
  stored: StoredPackage,
  { prices, ...change }: Omit<UpdateVariantRequest, 'updatedAt'>,
) {
  const rules = stored.priceRules as (BasePrice & { priority: number })[];
  const merged = { ...stored, isActive: stored.isActive ?? true, ...change };
  if (merged.maxPax < merged.minPax) throw refuse('maxPax', 'The maximum is below the minimum');
  const guests = merged as Parameters<typeof mergePrices>[2];
  const base = rules.filter((rule) => rule.priority === 0);
  const nextPrices = mergePrices(base, prices, guests);
  // Only while on sale: taking a package off sale is always possible.
  if (merged.isActive && !hasEveryPrice({ ...guests, prices: nextPrices })) {
    throw refuse('prices', 'A guest type has no price');
  }
  const priceRules = withoutOrphans(
    [
      ...nextPrices.map(({ paxType, amountMinor }) => ({ paxType, amountMinor, priority: 0 })),
      ...rules.filter((rule) => rule.priority > 0),
    ],
    new Date(),
  );
  return {
    ...change,
    priceRules,
    ...(change.allowChild !== undefined && { ageRules: ageRulesFor(change.allowChild) }),
    slots: merged.slots,
    capacity: merged.capacity,
    cutoffMinutes: merged.cutoffMinutes,
  };
}
