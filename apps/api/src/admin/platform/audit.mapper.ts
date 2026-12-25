import { AUDIT_ENTITIES, type AuditEntry } from '@safeadventures/shared';
import type { StoredAuditLog } from './audit.repository';
import { storedValue } from './stored-value';

export function toAuditEntry(row: StoredAuditLog, names: Map<string, string>): AuditEntry {
  const { _id, createdAt, actorId, action, entityType, entityId, meta } = row;
  return {
    id: String(_id),
    createdAt: createdAt.toISOString(),
    actorId,
    actorName: names.get(actorId) ?? 'Unknown',
    action,
    entityType: storedValue(AUDIT_ENTITIES, entityType, 'audit entity type'),
    entityId,
    ...(meta && Object.keys(meta).length > 0 && { details: meta }),
  };
}
