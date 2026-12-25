/** A rule after a change, judged as a whole, and whether the package can use it. Pure. */
import {
  createPriceRuleRequestSchema,
  type CreatePriceRuleRequest,
  type UpdatePriceRuleRequest,
} from '@safeadventures/shared';
import { DomainError } from '../platform/domain-error';
import type { StoredPriceRule } from './price-rule.repository';

const refuse = (path: string, message: string) =>
  new DomainError(400, 'VALIDATION_FAILED', [{ path, message }]);

/** A rule changes a base price, so the package must charge that guest type. */
export function assertHasBase(rules: readonly StoredPriceRule[], paxType: string): void {
  if (!rules.some((rule) => rule.priority === 0 && rule.paxType === paxType)) {
    throw refuse('paxType', 'This package has no price for that guest type');
  }
}

/** The stored rule with the change applied: `null` clears a field, a left-out field stays. */
export function changedRule(
  stored: StoredPriceRule,
  change: Omit<UpdatePriceRuleRequest, 'updatedAt'>,
): CreatePriceRuleRequest {
  const fields: Record<string, unknown> = { isActive: true, ...stored };
  delete fields.id;
  delete fields.updatedAt;
  const merged = Object.fromEntries(
    Object.entries({ ...fields, ...change }).filter(
      ([, value]) => value !== null && value !== undefined,
    ),
  );
  const result = createPriceRuleRequestSchema.safeParse(merged);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw refuse(issue?.path.join('.') || 'amountMinor', issue?.message ?? 'Not a price rule');
  }
  return result.data;
}
