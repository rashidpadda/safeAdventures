import { PARTNER_STATUSES, type PartnerApplication } from '@safeadventures/shared';
import { storedValue } from '../platform/stored-value';
import type { StoredApplication } from './partner.repository';

export function toApplication(
  stored: StoredApplication,
  names: Map<string, string>,
): PartnerApplication {
  return {
    id: String(stored._id),
    companyName: stored.companyName,
    licenceNo: stored.licenceNo,
    email: stored.email,
    phone: stored.phone,
    message: stored.message,
    status: storedValue(PARTNER_STATUSES, stored.status, 'partner status'),
    appliedAt: stored.createdAt.toISOString(),
    ...(stored.decidedAt && { decidedAt: stored.decidedAt.toISOString() }),
    ...(stored.decidedBy && { decidedByName: names.get(stored.decidedBy) ?? 'Unknown' }),
    ...(stored.note && { note: stored.note }),
  };
}
