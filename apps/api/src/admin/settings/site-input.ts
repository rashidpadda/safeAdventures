import {
  HOME_SECTIONS,
  mergeSiteSettings,
  REVIEW_PLATFORMS,
  SOCIAL_NETWORKS,
  type SiteSettings,
} from '@safeadventures/shared';
import { homeContent, textOverrides } from './home-content';
import { fail, loc, str, type Body } from './input-fields';

/** The website's settings as a save sends them: checked, trimmed and complete. */
export function siteSettingsFrom(body: Body): SiteSettings {
  const contact = (body.contact ?? {}) as Body;
  const whatsapp = str(contact.whatsapp, 20).replace(/\D/g, '');
  if (whatsapp && (whatsapp.length < 8 || whatsapp.length > 15))
    fail('WhatsApp number needs the country code and 8 to 15 digits');
  const email = str(contact.email, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Email address looks wrong');
  const announcement = (body.announcement ?? {}) as Body;
  const hero = (body.hero ?? {}) as Body;
  const sections = (body.sections ?? {}) as Body;
  const links = <K extends string>(value: unknown, keys: readonly K[], label: string) => {
    const raw = (value ?? {}) as Body;
    return Object.fromEntries(
      keys.map((key) => {
        const url = str(raw[key], 300).trim();
        if (url && !/^https:\/\/[^\s]+$/.test(url)) fail(`${label} link must start with https://`);
        return [key, url];
      }),
    ) as Record<K, string>;
  };
  return mergeSiteSettings({
    contact: {
      phone: str(contact.phone, 40),
      whatsapp,
      email,
      address: loc(contact.address ?? { en: '', ar: '' }, 'Address', 200),
    },
    announcement: {
      enabled: announcement.enabled !== false,
      text: loc(announcement.text ?? { en: '', ar: '' }, 'Announcement', 300),
    },
    hero: {
      kicker: loc(hero.kicker ?? { en: '', ar: '' }, 'Hero kicker', 120),
      title: loc(hero.title ?? { en: '', ar: '' }, 'Hero title', 200),
      body: loc(hero.body ?? { en: '', ar: '' }, 'Hero text', 600),
    },
    sections: Object.fromEntries(
      HOME_SECTIONS.map((key) => [key, sections[key] !== false]),
    ) as SiteSettings['sections'],
    reviewLinks: links(body.reviewLinks, REVIEW_PLATFORMS, 'Review'),
    social: links(body.social, SOCIAL_NETWORKS, 'Social'),
    home: homeContent(body.home),
    text: textOverrides(body.text),
  });
}
