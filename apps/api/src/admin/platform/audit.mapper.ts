import { auditEntrySchema, type AuditEntry } from '@safeadventures/shared';
import type { StoredAuditLog } from './audit.repository';

/** Null for a row that does not fit the contract, so one odd record cannot fail a whole list. */
export function toAuditEntry(row: StoredAuditLog, names: Map<string, string>): AuditEntry | null {
  const { _id, createdAt, actorId, action, entityType, entityId, meta } = row;
  const entry = auditEntrySchema.safeParse({
    id: String(_id),
    createdAt: createdAt?.toISOString(),
    actorId,
    actorName: names.get(actorId) ?? 'Unknown',
    action,
    entityType,
    entityId,
    ...(meta && Object.keys(meta).length > 0 && { details: meta }),
  });
  return entry.success ? entry.data : null;
}
