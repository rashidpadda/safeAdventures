import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import { tourReportQuerySchema, tourReportSchema } from './reports';

const sample = [
  {
    productId: '64b000000000000000000001',
    title: 'Test Safari',
    bookings: 4,
    guests: 11,
    revenueMinor: 141900,
    fillRate: 0.55,
  },
];

test('the tour report is strict and its amounts are whole', () => {
  assertContract(tourReportSchema, sample);
});

test('a tour without capacity has no fill rate, and a rate never exceeds 1', () => {
  const [row] = sample;
  assert.ok(tourReportSchema.safeParse([{ ...row, fillRate: null }]).success);
  assert.equal(tourReportSchema.safeParse([{ ...row, fillRate: 1.2 }]).success, false);
});

test('the range must not run backwards', () => {
  assert.ok(tourReportQuerySchema.safeParse({ from: '2027-01-01', to: '2027-01-01' }).success);
  assert.equal(
    tourReportQuerySchema.safeParse({ from: '2027-01-02', to: '2027-01-01' }).success,
    false,
  );
});
