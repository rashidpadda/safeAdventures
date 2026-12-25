import { moduleSource } from '@/lib/admin-api/registry';
import type { PaymentsClient } from '@/lib/admin-api/payments/client';
import { loadPaymentsClient } from '@/lib/admin-api/payments/load-client';

/** The client behind the payments screen. It only renders when the registry gives it one. */
export function paymentsClient(): Promise<PaymentsClient> {
  const client = loadPaymentsClient(moduleSource('payments'));
  if (!client) throw new Error('Payments were opened without a data client.');
  return client;
}
