import {
  ORDER_SOURCES,
  ORDER_STATUSES,
  type Customer,
  type CustomerDetail,
} from '@safeadventures/shared';
import { storedValue } from '../platform/stored-value';
import type { PersonOrder, StoredPerson } from './customer.repository';

export function toCustomer(person: StoredPerson): Customer {
  return {
    id: person._id,
    name: person.name ?? '',
    email: person.email ?? '',
    phone: person.phone ?? '',
    bookings: person.bookings,
    currency: 'AED',
    spendMinor: person.spendMinor,
    lastTrip: person.lastTrip ?? null,
    nextTrip: person.nextTrip ?? null,
    source: person.source ? storedValue(ORDER_SOURCES, person.source, 'order source') : null,
  };
}

export function toCustomerDetail(person: StoredPerson, orders: PersonOrder[]): CustomerDetail {
  return {
    ...toCustomer(person),
    orders: orders.map((order) => ({
      id: String(order._id),
      reference: order.reference,
      bookedAt: order.createdAt.toISOString(),
      status: storedValue(ORDER_STATUSES, order.status, 'order status'),
      totalMinor: order.totals.totalMinor,
    })),
  };
}
