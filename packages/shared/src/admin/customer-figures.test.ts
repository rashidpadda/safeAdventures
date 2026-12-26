import assert from 'node:assert/strict';
import { test } from 'node:test';
import { customersCsv, customerSummaryFrom } from './customer-figures';

const counts = {
  customers: 5,
  booked: 3,
  returning: 1,
  newThisMonth: 2,
  collectedMinor: 1000,
  collectedBookings: 3,
};

test('the returning share is of those who booked; the average is per booking with money', () => {
  assert.deepEqual(customerSummaryFrom(counts), {
    customers: 5,
    newThisMonth: 2,
    returningPercent: 33,
    averageSpendMinor: 333,
  });
});

test('nothing to divide by is null, not zero', () => {
  const none = { ...counts, booked: 0, returning: 0, collectedMinor: 0, collectedBookings: 0 };
  const summary = customerSummaryFrom(none);
  assert.equal(summary.returningPercent, null);
  assert.equal(summary.averageSpendMinor, null);
});

test('the CSV lists each person, neutralising formulas', () => {
  const csv = customersCsv([
    {
      id: 'a'.repeat(64),
      name: '=Test',
      email: 'a@example.test',
      phone: '+971500000000',
      bookings: 2,
      currency: 'AED',
      spendMinor: 12345,
      lastTrip: null,
      nextTrip: '2027-02-01',
      source: null,
    },
  ]);
  assert.equal(
    csv.trim().split('\r\n')[1],
    `"'=Test","a@example.test","+971500000000","2","123.45","","2027-02-01",""`,
  );
});
