import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changeText, statusOf, whenText } from './rule-text.ts';

test('when a rule applies, in words', () => {
  assert.equal(whenText({}), 'Always');
  assert.equal(
    whenText({ validFrom: '2027-01-01', validTo: '2027-01-31' }),
    '1 Jan 2027 to 31 Jan 2027',
  );
  assert.equal(whenText({ daysOfWeek: [6, 5] }), 'Fri, Sat');
  assert.equal(
    whenText({ validFrom: '2027-01-01', leadDays: 30 }),
    'From 1 Jan 2027 · booked 30+ days ahead',
  );
  assert.equal(
    whenText({ validTo: '2027-01-31', leadDays: 1 }),
    'Until 31 Jan 2027 · booked 1+ day ahead',
  );
});

test('what a rule does to the price', () => {
  assert.equal(changeText({ amountMinor: 14900 }), 'AED 149.00');
  assert.equal(changeText({ percent: 20 }), '+20%');
  assert.equal(changeText({ percent: -10 }), '−10%');
});

test('whether it is running', () => {
  const today = '2027-01-15';
  assert.equal(statusOf({ isActive: false }, today), 'off');
  assert.equal(statusOf({ isActive: true, validFrom: '2027-02-01' }, today), 'scheduled');
  assert.equal(statusOf({ isActive: true, validTo: '2027-01-01' }, today), 'ended');
  assert.equal(statusOf({ isActive: true, validFrom: today, validTo: today }, today), 'running');
});

test('a rule for a guest type the package no longer has is not used', () => {
  const rule = { isActive: true, paxType: 'vehicle' as const };
  assert.equal(statusOf(rule, '2027-01-15', ['adult', 'child']), 'unused');
  assert.equal(statusOf(rule, '2027-01-15', ['vehicle']), 'running');
});
