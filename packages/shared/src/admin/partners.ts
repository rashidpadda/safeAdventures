/**
 * `GET /v1/admin/partners/applications` (`bookings.read`) and
 * `POST …/:id/{approve|reject|ask}` (`partners.manage`), which answer with the application.
 * A decision is recorded only: no commission, invoices or partner logins (PHASE2_PLAN, OQ11).
 */
import { z } from 'zod';
import { objectIdSchema, timestampSchema } from './common';

/** `pending` is what the public form stores; the others come with the decisions. */
export const PARTNER_STATUSES = ['pending', 'approved', 'rejected', 'info_requested'] as const;
export type PartnerStatus = (typeof PARTNER_STATUSES)[number];

export const partnerApplicationSchema = z
  .object({
    id: objectIdSchema,
    companyName: z.string(),
    licenceNo: z.string(),
    email: z.string(),
    phone: z.string(),
    message: z.string(),
    status: z.enum(PARTNER_STATUSES),
    appliedAt: timestampSchema,
    decidedAt: timestampSchema.optional(),
    decidedByName: z.string().optional(),
    note: z.string().optional(),
  })
  .strict();
export type PartnerApplication = z.infer<typeof partnerApplicationSchema>;
export const partnerApplicationListSchema = z.array(partnerApplicationSchema);

export const PARTNER_DECISIONS = ['approve', 'reject', 'ask'] as const;
export type PartnerDecision = (typeof PARTNER_DECISIONS)[number];
/** An approved or rejected application is final. */
export const PARTNER_REFUSALS = ['already_decided'] as const;
export type PartnerRefusal = (typeof PARTNER_REFUSALS)[number];

export const partnerDecisionRequestSchema = z
  .object({ note: z.string().trim().max(500).optional() })
  .strict();
export type PartnerDecisionRequest = z.infer<typeof partnerDecisionRequestSchema>;
