import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PriceRuleRecord } from '@safeadventures/shared';
import { emptyRuleForm, newRuleOf, ruleChangeOf, ruleFormOf } from './rule-form.ts';

const shared = { id: '1'.repeat(24), prices: [{ paxType: 'adult' as const, amountMinor: 100 }] };

const stored: PriceRuleRecord = {
  id: '0'.repeat(24),
  variantId: '1'.repeat(24),
  updatedAt: '2027-01-01T08:00:00.000Z',
  paxType: 'adult',
  amountMinor: 14900,
  validFrom: '2027-01-01',
  validTo: '2027-01-31',
  daysOfWeek: [5, 6],
  priority: 5,
  isActive: true,
};

test('a new rule sends one way of pricing, in fils, and leaves empty conditions out', () => {
  const form = { ...emptyRuleForm(shared), value: '149.50' };
  assert.deepEqual(newRuleOf(form), {
    request: { paxType: 'adult', amountMinor: 14950, priority: 10, isActive: true },
    errors: {},
  });
  const percent = newRuleOf({ ...form, mode: 'percent' as const, value: '-15', leadDays: '30' });
  assert.equal(percent.request?.percent, -15);
  assert.equal(percent.request?.leadDays, 30);
  assert.equal('amountMinor' in (percent.request ?? {}), false);
});

test('bad boxes are named', () => {
  const form = emptyRuleForm(shared);
  assert.deepEqual(Object.keys(newRuleOf(form).errors), ['value']);
  const backwards = { ...form, value: '10', validFrom: '2027-02-01', validTo: '2027-01-01' };
  assert.deepEqual(Object.keys(newRuleOf(backwards).errors), ['validTo']);
  for (const value of ['0', '2.5', '101', '-91']) {
    assert.ok(newRuleOf({ ...form, mode: 'percent' as const, value }).errors.value, value);
  }
  assert.ok(newRuleOf({ ...form, value: '10', priority: '' }).errors.priority);
});

test('an edit sends only what changed; an emptied condition is cleared with null', () => {
  const form = ruleFormOf(stored);
  assert.equal(ruleChangeOf(stored, form), null);
  assert.deepEqual(ruleChangeOf(stored, { ...form, validTo: '', days: [] })?.request, {
    updatedAt: stored.updatedAt,
    validTo: null,
    daysOfWeek: null,
  });
  assert.deepEqual(ruleChangeOf(stored, { ...form, mode: 'percent', value: '10' })?.request, {
    updatedAt: stored.updatedAt,
    amountMinor: null,
    percent: 10,
  });
  assert.deepEqual(ruleChangeOf(stored, { ...form, value: '149.00' }), null);
});

test('a new rule starts on a guest type the package really has', () => {
  const vehicle = { id: shared.id, prices: [{ paxType: 'vehicle' as const, amountMinor: 100 }] };
  assert.equal(emptyRuleForm(vehicle).paxType, 'vehicle');
});

test('a percentage is typed as a plain whole number', () => {
  const form = { ...emptyRuleForm(shared), mode: 'percent' as const };
  for (const value of ['0x10', '1e1', ' ']) assert.ok(newRuleOf({ ...form, value }).errors.value);
});

test('an adult or vehicle price of 0 is refused, a free child is not', () => {
  const form = { ...emptyRuleForm(shared), value: '0' };
  assert.ok(newRuleOf(form).errors.value);
  assert.deepEqual(newRuleOf({ ...form, paxType: 'child' }).errors, {});
  const child: PriceRuleRecord = { ...stored, paxType: 'child', amountMinor: 0 };
  assert.ok(ruleChangeOf(child, { ...ruleFormOf(child), paxType: 'adult' })?.errors.value);
});
