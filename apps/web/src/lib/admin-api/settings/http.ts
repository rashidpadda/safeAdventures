/** The settings client over the API: `/v1/admin/site`, and the audit log for its history. */
import {
  auditListSchema,
  siteDocumentSchema,
  VERSION_REFUSALS,
  type SiteDocument,
  type VersionRefusal,
} from '@safeadventures/shared';
import { succeeded, type ClientResult } from '../client-result.ts';
import { httpRequest } from '../http-request.ts';
import type { SettingsClient } from './client.ts';

const SITE = '/v1/admin/site';
const HISTORY = '/v1/admin/audit?entity=site&pageSize=10';

/** The schema checks the versioned part; the website fields pass through as the API sent them. */
const documentOf = <Reason extends string>(
  result: ClientResult<unknown, Reason>,
): ClientResult<SiteDocument, Reason> =>
  result.ok ? succeeded(result.data as SiteDocument) : result;

export const createHttpSettingsClient = (): SettingsClient => ({
  get: async () => documentOf<never>(await httpRequest(SITE, siteDocumentSchema)),
  save: async (document) =>
    documentOf<VersionRefusal>(
      await httpRequest(SITE, siteDocumentSchema, {
        method: 'PUT',
        body: document,
        reasons: VERSION_REFUSALS,
      }),
    ),
  async history() {
    const result = await httpRequest(HISTORY, auditListSchema);
    return result.ok ? succeeded(result.data.items) : result;
  },
});
