/** Price rules of a package in the sample tours. */
import {
  createPriceRuleRequestSchema,
  updatePriceRuleRequestSchema,
  type PriceRuleRecord,
  type Product,
  type VersionRefusal,
} from '@safeadventures/shared';
import { failed, refused, succeeded, type ClientResult } from '../client-result.ts';
import type { TourOptionsClient } from './client.ts';
import type { TourStore } from './mock-store.ts';
import { nextVersion } from './next-version.ts';

type RuleClient = Pick<
  TourOptionsClient,
  'createPriceRule' | 'updatePriceRule' | 'deletePriceRule'
>;
type Package = Product['variants'][number];

/** The stored rule after a change: `null` clears a field, a left-out field stays. */
function changedRule(rule: PriceRuleRecord, change: object): PriceRuleRecord | null {
  const { id, variantId, updatedAt, ...fields } = rule;
  const merged = Object.fromEntries(
    Object.entries({ ...fields, ...change }).filter(([, value]) => value !== null),
  );
  const result = createPriceRuleRequestSchema.safeParse(merged);
  return result.success
    ? { ...result.data, id, variantId, updatedAt: nextVersion(updatedAt) }
    : null;
}

export function priceRules({ server, nextId, copyOf }: TourStore): RuleClient {
  /** Runs `work` on the package's rules; the rules it returns are kept. */
  function onRules<Data, Reason extends string = never>(
    variantId: string,
    work: (
      rules: Package['priceRules'],
    ) => { rules: Package['priceRules']; data: Data } | ClientResult<never, Reason>,
  ): ClientResult<Data, Reason> {
    for (const tour of server.visible()) {
      const variant = tour.variants.find((entry) => entry.id === variantId);
      if (!variant) continue;
      const result = work(variant.priceRules);
      if ('ok' in result) return result;
      variant.priceRules = result.rules;
      return succeeded(copyOf(result.data));
    }
    return failed('notFound');
  }

  return {
    createPriceRule: (variantId, input) =>
      server.answer(() => {
        const request = createPriceRuleRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        return onRules(variantId, (rules) => {
          const rule = { ...request.data, id: nextId(), variantId, updatedAt: nextVersion() };
          return { rules: [...rules, rule], data: rule };
        });
      }),
    updatePriceRule: (variantId, ruleId, input) =>
      server.answer(() => {
        const request = updatePriceRuleRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        return onRules(variantId, (rules) => {
          const current = rules.find((rule) => rule.id === ruleId);
          if (!current) return failed('notFound');
          const { updatedAt, ...change } = request.data;
          if (updatedAt !== current.updatedAt) return refused('version_conflict');
          const next = changedRule(current, change);
          if (!next) return failed('refused');
          return { rules: rules.map((rule) => (rule.id === ruleId ? next : rule)), data: next };
        });
      }),
    deletePriceRule: (variantId, ruleId) =>
      server.answer(() =>
        onRules(variantId, (rules) => {
          const kept = rules.filter((rule) => rule.id !== ruleId);
          if (kept.length === rules.length) return failed('notFound');
          return { rules: kept, data: { ok: true } };
        }),
      ),
  };
}
