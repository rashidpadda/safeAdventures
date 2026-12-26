/** Made-up company details; the licence numbers are left empty, as on a new installation. */
import { defaultSiteSettings, type SiteDocument } from '@safeadventures/shared';

const both = (en: string) => ({ en, ar: '' });

export function createSiteFixture(): SiteDocument {
  const site = defaultSiteSettings();
  return {
    ...site,
    updatedAt: '2027-01-01T08:00:00.000Z',
    contact: {
      ...site.contact,
      phone: '+971 50 000 0000',
      whatsapp: '971500000000',
      email: 'hello@example.test',
    },
    business: {
      legalName: 'Test Adventures LLC',
      licenceNo: '',
      dtcmNo: '',
      taxRegistrationNo: '',
      registeredAddress: both(''),
      supportHours: both('Every day, 8am to 10pm'),
      bookingPause: { isPaused: false, message: both('') },
    },
  };
}
