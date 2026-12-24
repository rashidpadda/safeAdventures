import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import { tourReportQuerySchema, tourReportSchema } from './reports';

const totals = { bookings: 4, guests: 11, revenueMinor: 141900, fillRate: 0.55 };
const rows = [
  {
    productId: '64b000000000000000000001',
    title: 'Test Safari',
    bookings: 4,
    guests: 11,
    revenueMinor: 141900,
    fillRate: 0.55,
  },
];
const sample = { rows, totals };

test('the tour report is strict and its amounts are whole', () => {
  assertContract(tourReportSchema, sample);
});

test('a tour without capacity has no fill rate, and a rate never exceeds 1', () => {
  const withRate = (fillRate: number | null) => ({
    rows: rows.map((row) => ({ ...row, fillRate })),
    totals: { ...totals, fillRate },
  });
  assert.ok(tourReportSchema.safeParse(withRate(null)).success);
  assert.equal(tourReportSchema.safeParse(withRate(1.2)).success, false);
});

test('the range must not run backwards', () => {
  assert.ok(tourReportQuerySchema.safeParse({ from: '2027-01-01', to: '2027-01-01' }).success);
  assert.equal(
    tourReportQuerySchema.safeParse({ from: '2027-01-02', to: '2027-01-01' }).success,
    false,
  );
});
