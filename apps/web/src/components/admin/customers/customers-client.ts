import { moduleSource } from '@/lib/admin-api/registry';
import type { CustomersClient } from '@/lib/admin-api/customers/client';
import { loadCustomersClient } from '@/lib/admin-api/customers/load-client';

/** The client behind the customer screens. It only renders when the registry gives it one. */
export function customersClient(): Promise<CustomersClient> {
  const client = loadCustomersClient(moduleSource('customers'));
  if (!client) throw new Error('Customers were opened without a data client.');
  return client;
}
