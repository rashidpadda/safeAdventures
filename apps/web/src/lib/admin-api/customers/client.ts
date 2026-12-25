/** The customer screens talk to this and never know whether the data is sample or real. */
import type {
  CustomerDetail,
  customerExportQuerySchema,
  customerListQuerySchema,
  customerListSchema,
} from '@safeadventures/shared';
import type { z } from 'zod';
import type { ClientResult } from '../client-result.ts';

export type CustomerListInput = z.input<typeof customerListQuerySchema>;
export type CustomerExportInput = z.input<typeof customerExportQuerySchema>;
export type CustomerList = z.infer<typeof customerListSchema>;

export interface CustomersClient {
  list(query: CustomerListInput): Promise<ClientResult<CustomerList>>;
  get(customerId: string): Promise<ClientResult<CustomerDetail>>;
  /** The CSV file's text. */
  exportCsv(query: CustomerExportInput): Promise<ClientResult<string>>;
}
