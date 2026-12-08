import type { Localized } from './constants';

/** Home page sections an admin can switch on or off, in page order. */
export const HOME_SECTIONS = [
  'welcome',
  'stats',
  'desert',
  'gallery',
  'fleet',
  'driver',
  'places',
  'airport',
  'why',
  'how',
  'faq',
  'cta',
  'newsletter',
] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

/** Site-wide content edited in the admin. Empty text means "use the built-in wording". */
export interface SiteSettings {
  contact: {
    /** Shown as written, e.g. +971 50 834 3662 */
    phone: string;
    /** Digits only with country code, e.g. 971508343662 */
    whatsapp: string;
    email: string;
    address: Localized;
  };
  announcement: { enabled: boolean; text: Localized };
  hero: { kicker: Localized; title: Localized; body: Localized };
  sections: Record<HomeSection, boolean>;
}

const empty = (): Localized => ({ en: '', ar: '' });

export function defaultSiteSettings(): SiteSettings {
  return {
    contact: {
      phone: '+971 50 834 3662',
      whatsapp: '971508343662',
      email: 'hello@safeadventures.ae',
      address: {
        en: 'Business Bay, Dubai, United Arab Emirates',
        ar: 'الخليج التجاري، دبي، الإمارات العربية المتحدة',
      },
    },
    announcement: { enabled: true, text: empty() },
    hero: { kicker: empty(), title: empty(), body: empty() },
    sections: Object.fromEntries(HOME_SECTIONS.map((key) => [key, true])) as Record<
      HomeSection,
      boolean
    >,
  };
}

/** Fill gaps in stored settings with defaults, so new fields work on old data. */
export function mergeSiteSettings(stored: Partial<SiteSettings> | null | undefined): SiteSettings {
  const base = defaultSiteSettings();
  if (!stored) return base;
  return {
    contact: {
      ...base.contact,
      ...stored.contact,
      address: { ...base.contact.address, ...stored.contact?.address },
    },
    announcement: {
      enabled: stored.announcement?.enabled ?? base.announcement.enabled,
      text: { ...base.announcement.text, ...stored.announcement?.text },
    },
    hero: {
      kicker: { ...base.hero.kicker, ...stored.hero?.kicker },
      title: { ...base.hero.title, ...stored.hero?.title },
      body: { ...base.hero.body, ...stored.hero?.body },
    },
    sections: { ...base.sections, ...stored.sections },
  };
}
