/** `GET /v1/admin/audit` (`team.manage`). Read only: the log is never edited or deleted. */
import { z } from 'zod';
import { listQuerySchema, objectIdSchema, pageSchema, timestampSchema } from './common';

export const AUDIT_ENTITIES = [
  'order',
  'product',
  'category',
  'site',
  'post',
  'asset',
  'availability',
  'partner',
  'promo',
  'user',
] as const;
export type AuditEntity = (typeof AUDIT_ENTITIES)[number];

export const auditListQuerySchema = listQuerySchema.extend({
  entity: z.enum(AUDIT_ENTITIES).optional(),
  actorId: objectIdSchema.optional(),
});
export type AuditListQuery = z.infer<typeof auditListQuerySchema>;

export const auditEntrySchema = z
  .object({
    id: objectIdSchema,
    createdAt: timestampSchema,
    actorId: z.string(),
    actorName: z.string(),
    /** Such as "product.update". */
    action: z.string(),
    entityType: z.enum(AUDIT_ENTITIES),
    entityId: z.string(),
    /** What the action recorded; before and after values for money, price, role and settings. */
    details: z.record(z.unknown()).optional(),
  })
  .strict();
export type AuditEntry = z.infer<typeof auditEntrySchema>;
export const auditListSchema = pageSchema(auditEntrySchema);
