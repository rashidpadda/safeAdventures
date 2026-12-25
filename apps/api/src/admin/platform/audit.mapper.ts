import { AUDIT_ENTITIES, type AuditEntry } from '@safeadventures/shared';
import type { StoredAuditLog } from './audit.repository';

function entityOf(stored: string): AuditEntry['entityType'] {
  const known = AUDIT_ENTITIES.find((entity) => entity === stored);
  if (!known) throw new Error(`Audit log holds an unknown entity type: ${stored}`);
  return known;
}

export function toAuditEntry(row: StoredAuditLog, names: Map<string, string>): AuditEntry {
  const { _id, createdAt, actorId, action, entityType, entityId, meta } = row;
  return {
    id: String(_id),
    createdAt: createdAt.toISOString(),
    actorId,
    actorName: names.get(actorId) ?? 'Unknown',
    action,
    entityType: entityOf(entityType),
    entityId,
    ...(meta && Object.keys(meta).length > 0 && { details: meta }),
  };
}
