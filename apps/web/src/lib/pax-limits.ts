/**
 * Guest limits of the booking card, mirroring the pricing rules in `quotePrice`
 * (`@safeadventures/shared`): at least one adult, seats = adults + children must be between the
 * option's minPax and maxPax, children and infants only when the option allows them. Infants take
 * no seat. Pure, so it is unit tested; the API stays the authority.
 */
export interface PaxRules {
  minPax: number;
  maxPax: number;
  allowChild: boolean;
  allowInfant: boolean;
}

export interface Pax {
  adult: number;
  child: number;
  infant: number;
}

export interface PaxBounds {
  adult: { min: number; max: number };
  child: { min: number; max: number };
  infant: { min: number; max: number };
}

/** Per-type stepper limits for the current guests, so no step can break the seat rules. */
export function paxBounds(rules: PaxRules, pax: Pax): PaxBounds {
  const adultMin = Math.max(1, rules.minPax - pax.child);
  const childMin = Math.max(0, rules.minPax - pax.adult);
  return {
    adult: { min: adultMin, max: Math.max(adultMin, rules.maxPax - pax.child) },
    child: {
      min: rules.allowChild ? childMin : 0,
      max: rules.allowChild ? Math.max(childMin, rules.maxPax - pax.adult) : 0,
    },
    infant: { min: 0, max: rules.allowInfant ? rules.maxPax : 0 },
  };
}

/** Guests adjusted to a (new) option: enough seats, not too many, nothing the option disallows. */
export function fitPax(rules: PaxRules, pax: Pax): Pax {
  let { adult, child, infant } = pax;
  if (!rules.allowChild) child = 0;
  if (!rules.allowInfant) infant = 0;
  adult = Math.max(1, adult);
  while (adult + child > rules.maxPax && child > 0) child -= 1;
  adult = Math.min(adult, Math.max(1, rules.maxPax));
  if (adult + child < rules.minPax) adult = Math.max(1, rules.minPax - child);
  return { adult, child, infant };
}
