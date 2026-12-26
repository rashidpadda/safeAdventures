/** The partners client over the API: `/v1/admin/partners/applications`. */
import {
  PARTNER_REFUSALS,
  partnerApplicationListSchema,
  partnerApplicationSchema,
} from '@safeadventures/shared';
import { httpRequest } from '../http-request.ts';
import type { PartnersClient } from './client.ts';

const APPLICATIONS = '/v1/admin/partners/applications';

export const createHttpPartnersClient = (): PartnersClient => ({
  applications: () => httpRequest(APPLICATIONS, partnerApplicationListSchema),
  decide: (applicationId, decision, body) =>
    httpRequest(
      `${APPLICATIONS}/${encodeURIComponent(applicationId)}/${decision}`,
      partnerApplicationSchema,
      { method: 'POST', body, reasons: PARTNER_REFUSALS },
    ),
});
