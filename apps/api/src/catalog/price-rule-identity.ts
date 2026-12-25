/**
 * A price rule above the base is edited on its own, so it needs an id and a version. Both live
 * inside the stored rule. Base prices (priority 0) belong to the package and get neither.
 */
import { Types } from 'mongoose';

export interface StoredRule {
  priority: number;
  id?: string;
  updatedAt?: Date;
}

export const newRuleId = () => String(new Types.ObjectId());

export const needsIdentity = (rule: StoredRule) => rule.priority > 0 && !rule.id;

export function identifiedRules<Rule extends StoredRule>(rules: readonly Rule[], at: Date): Rule[] {
  return rules.map((rule) =>
    needsIdentity(rule) ? { ...rule, id: newRuleId(), updatedAt: rule.updatedAt ?? at } : rule,
  );
}

/**
 * Renames each rule whose id is in `taken`, and takes every other id it meets. Passing one set
 * through several packages leaves each shared id with the first rule that carried it.
 */
export function unsharedRules<Rule extends StoredRule>(
  rules: readonly Rule[],
  taken: Set<string>,
  at: Date,
): Rule[] {
  return rules.map((rule) => {
    if (!rule.id) return rule;
    if (taken.has(rule.id)) return { ...rule, id: newRuleId(), updatedAt: at };
    taken.add(rule.id);
    return rule;
  });
}
