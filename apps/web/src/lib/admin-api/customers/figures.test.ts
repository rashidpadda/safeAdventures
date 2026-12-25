import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOrderFixtures } from '../orders/fixtures.ts';
import { customerSummaryOf } from './figures.ts';
import { createCustomerFixtures } from './fixtures.ts';

const NOW = new Date('2027-03-20T08:00:00.000Z');
const people = createCustomerFixtures(NOW);
const orders = createOrderFixtures(NOW);

test('figures count who booked, who is new this month and who came back', () => {
  const figures = customerSummaryOf(people, orders, NOW);
  const booked = people.filter((person) => person.bookings > 0);
  assert.equal(figures.customers, people.length);
  assert.equal(figures.newThisMonth, booked.length);
  const returning = booked.filter((person) => person.bookings > 1).length;
  assert.equal(figures.returningPercent, Math.round((returning * 100) / booked.length));
  assert.ok(figures.averageSpendMinor && figures.averageSpendMinor > 0);
});

test('months later nobody is new and nothing was booked in the window', () => {
  const later = customerSummaryOf(people, orders, new Date('2027-09-01T08:00:00.000Z'));
  assert.equal(later.newThisMonth, 0);
  assert.equal(later.averageSpendMinor, null);
  assert.equal(later.customers, people.length);
});

test('with nobody there is no share and no average', () => {
  assert.deepEqual(customerSummaryOf([], orders, NOW), {
    customers: 0,
    newThisMonth: 0,
    returningPercent: null,
    averageSpendMinor: null,
  });
});
