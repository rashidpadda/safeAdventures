/** The promo client over the API: `/v1/admin/promos`. */
import {
  PROMO_REFUSALS,
  promoListSchema,
  promoSchema,
  promoStatsSchema,
} from '@safeadventures/shared';
import { httpRequest } from '../http-request.ts';
import type { PromosClient } from './client.ts';

const PROMOS = '/v1/admin/promos';

export const createHttpPromosClient = (): PromosClient => ({
  list: () => httpRequest(PROMOS, promoListSchema),
  stats: (days) => httpRequest(`${PROMOS}/stats?days=${days}`, promoStatsSchema),
  create: (body) =>
    httpRequest(PROMOS, promoSchema, { method: 'POST', body, reasons: PROMO_REFUSALS }),
  update: (id, body) =>
    httpRequest(`${PROMOS}/${encodeURIComponent(id)}`, promoSchema, {
      method: 'PATCH',
      body,
      reasons: PROMO_REFUSALS,
    }),
});
