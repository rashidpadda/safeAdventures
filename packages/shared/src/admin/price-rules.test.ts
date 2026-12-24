import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sampleRule } from './catalog-samples.test';
import { assertContract } from './contract-checks.test';
import {
  createPriceRuleRequestSchema,
  priceRuleListSchema,
  updatePriceRuleRequestSchema,
} from './price-rules';

const { id, variantId, ...rule } = sampleRule;
const OPTIONAL = ['dateFrom', 'dateTo', 'weekdays', 'leadDays', 'amountMinor'];

test('price rules are strict', () => {
  assertContract(priceRuleListSchema, [sampleRule], OPTIONAL);
});

test('a rule sets an amount or a percentage, not both and not neither', () => {
  const { amountMinor, ...base } = rule;
  assert.ok(createPriceRuleRequestSchema.safeParse(rule).success);
  assert.ok(createPriceRuleRequestSchema.safeParse({ ...base, percent: -10 }).success);
  for (const change of [{}, { amountMinor: 100, percent: 10 }, { percent: 0 }, { percent: -91 }]) {
    assert.equal(createPriceRuleRequestSchema.safeParse({ ...base, ...change }).success, false);
  }
});

test('the base price (priority 0) is not a rule, and ranges run forwards', () => {
  for (const change of [{ priority: 0 }, { weekdays: [7] }, { dateFrom: '2027-02-01' }]) {
    assert.equal(createPriceRuleRequestSchema.safeParse({ ...rule, ...change }).success, false);
  }
  assert.ok(updatePriceRuleRequestSchema.safeParse({ isActive: false }).success);
  assert.equal(updatePriceRuleRequestSchema.safeParse({}).success, false);
});
