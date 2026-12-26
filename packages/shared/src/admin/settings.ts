/**
 * The business part of the site settings, sent and received as the `business` field of
 * `GET/PUT /v1/admin/site` (`settings.write`). The rest of that document is `SiteSettings`.
 * Empty text means "not set": the storefront keeps its placeholder.
 */
import { z } from 'zod';
import type { SiteSettings } from '../site';
import { timestampSchema } from './common';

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

/** The business values anyone may read: those a page shows. Legal name and licence number wait. */
export type PublicBusiness = Omit<BusinessSettings, 'legalName' | 'licenceNo'>;

/** What `GET /v1/site/settings` answers to anyone. */
export type PublicSiteSettings = SiteSettings & { business: PublicBusiness };

/** Picks field by field, so a value added later stays private until it is listed here. */
export function publicBusinessOf(business: BusinessSettings): PublicBusiness {
  const { dtcmNo, taxRegistrationNo, registeredAddress, supportHours, bookingPause } = business;
  return { dtcmNo, taxRegistrationNo, registeredAddress, supportHours, bookingPause };
}

/** What the site has until the owner fills these in. */
export function defaultBusinessSettings(): BusinessSettings {
  const blank = () => ({ en: '', ar: '' });
  return {
    legalName: '',
    licenceNo: '',
    dtcmNo: '',
    taxRegistrationNo: '',
    registeredAddress: blank(),
    supportHours: blank(),
    bookingPause: { isPaused: false, message: blank() },
  };
}

/** The whole document `GET/PUT /v1/admin/site` carries. */
export type SiteDocument = SiteSettings & {
  business: BusinessSettings;
  /** The version a change to the business settings is made on. */
  updatedAt: string;
};

/** The answer. The rest of the document is the site settings, checked by the API's own readers. */
export const siteDocumentSchema = z
  .object({ business: businessSettingsSchema, updatedAt: timestampSchema })
  .passthrough();

/** A save. Without `business` the stored business settings are kept. */
export const siteSaveSchema = z
  .object({
    business: businessSettingsSchema.optional(),
    updatedAt: timestampSchema.optional(),
  })
  .passthrough()
  .refine(({ business, updatedAt }) => !business || updatedAt !== undefined, {
    path: ['updatedAt'],
    message: 'Give the version the business settings were read at',
  });
export type SiteSave = z.infer<typeof siteSaveSchema>;
