/**
 * The business part of the site settings, sent and received as the `business` field of
 * `GET/PUT /v1/admin/site` (`settings.write`). The rest of that document is `SiteSettings`.
 * Empty text means "not set": the storefront keeps its placeholder.
 */
import { z } from 'zod';
import type { SiteSettings } from '../site';

const line = z.string().trim().max(200);
const localized = z.object({ en: line, ar: line }).strict();

export const businessSettingsSchema = z
  .object({
    legalName: line,
    licenceNo: line,
    dtcmNo: line,
    taxRegistrationNo: line,
    registeredAddress: localized,
    supportHours: localized,
    /** While paused the storefront takes no new bookings and shows the message. */
    bookingPause: z.object({ isPaused: z.boolean(), message: localized }).strict(),
  })
  .strict();
export type BusinessSettings = z.infer<typeof businessSettingsSchema>;

/** The whole document `GET/PUT /v1/admin/site` carries. A save sends all of it. */
export type SiteDocument = SiteSettings & { business: BusinessSettings };
