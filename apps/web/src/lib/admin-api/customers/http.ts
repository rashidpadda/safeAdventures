/** The customers client over the API: `/v1/admin/customers`. */
import { customerDetailSchema, customerListSchema } from '@safeadventures/shared';
import { httpRequest, httpText } from '../http-request.ts';
import { queryString } from '../query-string.ts';
import type { CustomersClient } from './client.ts';

const CUSTOMERS = '/v1/admin/customers';

export const createHttpCustomersClient = (): CustomersClient => ({
  list: (query) => httpRequest(`${CUSTOMERS}${queryString(query)}`, customerListSchema),
  get: (customerId) =>
    httpRequest(`${CUSTOMERS}/${encodeURIComponent(customerId)}`, customerDetailSchema),
  exportCsv: (query) => httpText(`${CUSTOMERS}/export.csv${queryString(query)}`),
});
