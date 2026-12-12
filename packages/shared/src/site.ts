import type { Localized } from './constants';

/** Home page sections an admin can switch on or off, in page order. */
export const HOME_SECTIONS = [
  'intro',
  'adventures',
  'packages',
  'timeline',
  'showcase',
  'gallery',
  'safety',
  'testimonials',
  'faq',
  'cta',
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
  /** Public review pages. Empty means "not set up yet"; the site hides that badge. */
  reviewLinks: Record<ReviewPlatform, string>;
  /** Social profiles. Empty ones are hidden. */
  social: Record<SocialNetwork, string>;
  /** Photos, videos, lists and numbers on the home page. Empty means "use the built-in content". */
  home: HomeContent;
  /**
   * Replacement wording for any text on the website, keyed by its message path
   * (for example "landing.faq.title"). Missing or empty means the built-in wording.
   */
  text: Record<string, Localized>;
}

export const ADVENTURE_GROUPS = ['extreme', 'classic', 'cultural', 'sky', 'night'] as const;
export type AdventureGroup = (typeof ADVENTURE_GROUPS)[number];
export const GALLERY_CATEGORIES = ['adventure', 'camp', 'sunset', 'night', 'guests'] as const;
export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];
export const HOME_VIDEO_SLOTS = ['hero', 'trailer', 'cta'] as const;
export type HomeVideoSlot = (typeof HOME_VIDEO_SLOTS)[number];

export interface HomeStat {
  value: number;
  decimals: number;
  suffix: string;
  label: Localized;
}

/** Changes to one built-in adventure card. Empty strings and null keep the built-in value. */
export interface AdventureOverride {
  hidden: boolean;
  image: string;
  thrill: number | null;
  /** Product the Book button opens. Empty keeps the built-in link. */
  productSlug: string;
}

/** An adventure card added in the admin. */
export interface CustomAdventure {
  id: string;
  name: Localized;
  desc: Localized;
  duration: Localized;
  image: string;
  group: AdventureGroup;
  family: boolean;
  thrill: number;
  /** Empty means "price on request" with a WhatsApp button. */
  productSlug: string;
}

export interface PackageOverride {
  hidden: boolean;
  image: string;
  productSlug: string;
  popular: boolean | null;
}

export interface GalleryPhoto {
  image: string;
  category: GalleryCategory;
  tall: boolean;
  alt: Localized;
}

export interface FaqItem {
  q: Localized;
  a: Localized;
}

export interface HomeContent {
  /** Video file name in /videos (without .mp4) or an https link to an MP4. Empty = built-in. */
  videos: Record<HomeVideoSlot, string>;
  /** Empty list = built-in figures. */
  stats: HomeStat[];
  adventures: Record<string, AdventureOverride>;
  customAdventures: CustomAdventure[];
  packages: Record<string, PackageOverride>;
  /** Empty list = built-in photos. */
  gallery: GalleryPhoto[];
  /** Empty list = built-in questions. */
  faq: FaqItem[];
}

export function defaultHomeContent(): HomeContent {
  return {
    videos: { hero: '', trailer: '', cta: '' },
    stats: [],
    adventures: {},
    customAdventures: [],
    packages: {},
    gallery: [],
    faq: [],
  };
}

export const REVIEW_PLATFORMS = ['google', 'tripadvisor', 'getyourguide'] as const;
export type ReviewPlatform = (typeof REVIEW_PLATFORMS)[number];
export const SOCIAL_NETWORKS = ['instagram', 'facebook', 'tiktok', 'youtube'] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

const blankLinks = <K extends string>(keys: readonly K[]) =>
  Object.fromEntries(keys.map((key) => [key, ''])) as Record<K, string>;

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
    reviewLinks: blankLinks(REVIEW_PLATFORMS),
    social: blankLinks(SOCIAL_NETWORKS),
    home: defaultHomeContent(),
    text: {},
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
    reviewLinks: { ...base.reviewLinks, ...stored.reviewLinks },
    social: { ...base.social, ...stored.social },
    home: {
      ...base.home,
      ...stored.home,
      videos: { ...base.home.videos, ...stored.home?.videos },
    },
    text: { ...stored.text },
  };
}

/** Placeholders such as {count} in a message. Edited wording must keep the same ones. */
export function messagePlaceholders(text: string): string[] {
  return [...new Set([...text.matchAll(/\{\s*([A-Za-z0-9_]+)/g)].map((m) => m[1]!))].sort();
}

/** True when edited wording can safely replace the built-in message. */
export function isSafeMessage(original: string, edited: string): boolean {
  let depth = 0;
  for (const char of edited) {
    if (char === '{') depth++;
    if (char === '}') depth--;
    if (depth < 0) return false;
  }
  if (depth !== 0) return false;
  return messagePlaceholders(original).join() === messagePlaceholders(edited).join();
}
