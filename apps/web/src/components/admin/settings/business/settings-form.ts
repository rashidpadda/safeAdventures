/** The boxes of the settings screen, and where each lives in the site document. Pure. */
import type { SiteDocument } from '@safeadventures/shared';

export interface SettingsForm {
  legalName: string;
  licenceNo: string;
  dtcmNo: string;
  taxRegistrationNo: string;
  addressEn: string;
  addressAr: string;
  phone: string;
  whatsapp: string;
  email: string;
  hoursEn: string;
  hoursAr: string;
  isPaused: boolean;
  messageEn: string;
  messageAr: string;
}
export type SettingsField = keyof SettingsForm;
export type SettingsEdits = Partial<SettingsForm>;

export function formOf({ business, contact }: SiteDocument): SettingsForm {
  return {
    legalName: business.legalName,
    licenceNo: business.licenceNo,
    dtcmNo: business.dtcmNo,
    taxRegistrationNo: business.taxRegistrationNo,
    addressEn: business.registeredAddress.en,
    addressAr: business.registeredAddress.ar,
    phone: contact.phone,
    whatsapp: contact.whatsapp,
    email: contact.email,
    hoursEn: business.supportHours.en,
    hoursAr: business.supportHours.ar,
    isPaused: business.bookingPause.isPaused,
    messageEn: business.bookingPause.message.en,
    messageAr: business.bookingPause.message.ar,
  };
}

/** The document with these boxes written over it; everything else in it is kept. */
export function withForm(site: SiteDocument, form: SettingsForm): SiteDocument {
  return {
    ...site,
    contact: { ...site.contact, phone: form.phone, whatsapp: form.whatsapp, email: form.email },
    business: {
      legalName: form.legalName,
      licenceNo: form.licenceNo,
      dtcmNo: form.dtcmNo,
      taxRegistrationNo: form.taxRegistrationNo,
      registeredAddress: { en: form.addressEn, ar: form.addressAr },
      supportHours: { en: form.hoursEn, ar: form.hoursAr },
      bookingPause: {
        isPaused: form.isPaused,
        message: { en: form.messageEn, ar: form.messageAr },
      },
    },
  };
}
