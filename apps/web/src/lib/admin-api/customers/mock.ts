/** The customer screens' data client on the sample bookings. */
import {
  customerExportQuerySchema,
  customerListQuerySchema,
  type Customer,
  type CustomerDetail,
  type CustomerSegment,
  type CustomerSort,
} from '@safeadventures/shared';
import { failed, succeeded } from '../client-result.ts';
import { csvOf } from '../csv.ts';
import { createMockServer, type MockOptions } from '../mock-server.ts';
import { createOrderFixtures } from '../orders/fixtures.ts';
import type { CustomersClient } from './client.ts';
import { customerSummaryOf } from './figures.ts';
import { createCustomerFixtures } from './fixtures.ts';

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

const SORTS: Record<CustomerSort, (a: Customer, b: Customer) => number> = {
  // Dates compare as text. "9999" is after every one, so people with no trip ahead come last.
  nextTrip: (a, b) => {
    const [first, second] = [a.nextTrip ?? '9999', b.nextTrip ?? '9999'];
    return first < second ? -1 : first > second ? 1 : 0;
  },
  '-spend': (a, b) => b.spendMinor - a.spendMinor,
};

const IN_SEGMENT: Record<CustomerSegment, (person: Customer) => boolean> = {
  all: () => true,
  upcoming: (person) => person.nextTrip !== null,
  returning: (person) => person.bookings > 1,
};

/** The list carries no orders; they are read with the one customer. */
const summaryOf = (person: CustomerDetail): Customer => ({
  id: person.id,
  name: person.name,
  email: person.email,
  phone: person.phone,
  bookings: person.bookings,
  currency: person.currency,
  spendMinor: person.spendMinor,
  lastTrip: person.lastTrip,
  nextTrip: person.nextTrip,
  source: person.source,
});

export function createMockCustomersClient(options: MockOptions = {}): CustomersClient {
  const now = options.now?.() ?? new Date();
  const people = createCustomerFixtures(now);
  const orders = createOrderFixtures(now);
  const server = createMockServer(people, options);

  const matching = (segment: CustomerSegment, sort: CustomerSort, q?: string) => {
    const text = q?.trim().toLowerCase() ?? '';
    return server
      .visible()
      .filter(IN_SEGMENT[segment])
      .filter((person) =>
        [person.name, person.email, person.phone].some((value) =>
          value.toLowerCase().includes(text),
        ),
      )
      .sort(SORTS[sort]);
  };

  return {
    list: (input) =>
      server.answer(() => {
        const query = customerListQuerySchema.safeParse(input);
        if (!query.success) return failed('refused');
        const { segment, sort, q, page, pageSize } = query.data;
        const found = matching(segment, sort, q);
        const items = found.slice((page - 1) * pageSize, page * pageSize).map(summaryOf);
        const summary = customerSummaryOf(server.visible(), orders, now);
        return succeeded({ items, total: found.length, page, pageSize, summary });
      }),
    get: (customerId) =>
      server.answer(() => {
        const person = server.visible().find((entry) => entry.id === customerId);
        return person ? succeeded(structuredClone(person)) : failed('notFound');
      }),
    exportCsv: (input) =>
      server.answer(() => {
        const query = customerExportQuerySchema.safeParse(input);
        if (!query.success) return failed('refused');
        const { segment, sort, q } = query.data;
        const lines = matching(segment, sort, q).map((person) => [
          person.name,
          person.email,
          person.phone,
          String(person.bookings),
          (person.spendMinor / 100).toFixed(2),
          person.lastTrip ?? '',
          person.nextTrip ?? '',
          person.source ?? '',
        ]);
        return succeeded(csvOf(HEADER, lines));
      }),
  };
}
