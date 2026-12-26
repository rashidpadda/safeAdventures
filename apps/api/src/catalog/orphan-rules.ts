/**
 * A rule changes a base price. When a package stops selling a guest type (or the vehicle), the
 * rules of that type are switched off, so they cannot come back to life over a later price.
 */

export interface TypedRule {
  paxType: string;
  priority: number;
  isActive?: boolean;
  updatedAt?: Date;
}

export function withoutOrphans<Rule extends TypedRule>(rules: readonly Rule[], at: Date): Rule[] {
  const bases = new Set(rules.filter((rule) => rule.priority === 0).map((rule) => rule.paxType));
  return rules.map((rule) =>
    rule.priority > 0 && rule.isActive !== false && !bases.has(rule.paxType)
      ? { ...rule, isActive: false, updatedAt: at }
      : rule,
  );
}
