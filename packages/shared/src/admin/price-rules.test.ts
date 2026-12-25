import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sampleRule } from './catalog-samples.test';
import { assertContract } from './contract-checks.test';
import {
  createPriceRuleRequestSchema,
  priceRuleListSchema,
  updatePriceRuleRequestSchema,
} from './price-rules';

const { id, variantId, updatedAt, ...rule } = sampleRule;
const OPTIONAL = ['validFrom', 'validTo', 'daysOfWeek', 'leadDays', 'amountMinor'];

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
  for (const change of [{ priority: 0 }, { daysOfWeek: [7] }, { validFrom: '2027-02-01' }]) {
    assert.equal(createPriceRuleRequestSchema.safeParse({ ...rule, ...change }).success, false);
  }
  assert.ok(updatePriceRuleRequestSchema.safeParse({ isActive: false }).success);
  assert.equal(updatePriceRuleRequestSchema.safeParse({}).success, false);
});

test('a change can remove conditions', () => {
  const cleared = { validFrom: null, validTo: null, daysOfWeek: null, leadDays: null };
  assert.deepEqual(updatePriceRuleRequestSchema.parse(cleared), cleared);
  assert.equal(updatePriceRuleRequestSchema.safeParse({ priority: null }).success, false);
});

test('switching between a price and a percentage clears the other one', () => {
  for (const change of [
    { amountMinor: null, percent: 10 },
    { percent: null, amountMinor: 100 },
  ]) {
    assert.ok(updatePriceRuleRequestSchema.safeParse(change).success, JSON.stringify(change));
  }
  // A rule must keep one of the two.
  for (const change of [
    { amountMinor: null },
    { percent: null },
    { amountMinor: null, percent: null },
  ]) {
    assert.equal(updatePriceRuleRequestSchema.safeParse(change).success, false);
  }
});

test('only a child or an infant may be priced at 0', () => {
  for (const paxType of ['adult', 'vehicle']) {
    const free = { ...rule, paxType, amountMinor: 0 };
    assert.equal(createPriceRuleRequestSchema.safeParse(free).success, false);
    assert.equal(
      updatePriceRuleRequestSchema.safeParse({ paxType, amountMinor: 0 }).success,
      false,
    );
  }
  for (const paxType of ['child', 'infant']) {
    assert.ok(createPriceRuleRequestSchema.safeParse({ ...rule, paxType, amountMinor: 0 }).success);
  }
});
