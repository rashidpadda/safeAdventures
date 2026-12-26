/** The customer screen's figures and file, sample data and API alike. */
import { csvOf } from './csv';
import type { Customer, CustomerSummary } from './customers';

export interface CustomerCounts {
  customers: number;
  /** Of them, those with at least one booking. */
  booked: number;
  /** Of those, the ones with more than one. */
  returning: number;
  /** Those whose first booking is in this month. */
  newThisMonth: number;
  /** Money kept from bookings of the last 90 days, and how many bookings it came from. */
  collectedMinor: number;
  collectedBookings: number;
}

export function customerSummaryFrom(counts: CustomerCounts): CustomerSummary {
  const { customers, booked, returning, newThisMonth } = counts;
  const { collectedMinor, collectedBookings } = counts;
  return {
    customers,
    newThisMonth,
    returningPercent: booked ? Math.round((returning * 100) / booked) : null,
    averageSpendMinor: collectedBookings ? Math.round(collectedMinor / collectedBookings) : null,
  };
}

const HEADER = [
  'Name',
  'Email',
  'Phone',
  'Bookings',
  'Spend AED',
  'Last trip',
  'Next trip',
  'First channel',
];

export function customersCsv(people: readonly Customer[]): string {
  const lines = people.map((person) => [
    person.name,
    person.email,
    person.phone,
    String(person.bookings),
    (person.spendMinor / 100).toFixed(2),
    person.lastTrip ?? '',
    person.nextTrip ?? '',
    person.source ?? '',
  ]);
  return csvOf(HEADER, lines);
}
