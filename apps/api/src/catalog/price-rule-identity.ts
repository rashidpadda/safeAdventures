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
