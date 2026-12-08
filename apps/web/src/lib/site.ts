import { defaultSiteSettings, mergeSiteSettings, type SiteSettings } from '@safeadventures/shared';
import { apiGet } from './catalog';

/** Site settings from the admin, with built-in defaults when the API is unreachable. */
export async function getSiteSettings(): Promise<SiteSettings> {
  const live = await apiGet<SiteSettings>('/v1/site/settings');
  if (live) return mergeSiteSettings(live);
  const fallback = defaultSiteSettings();
  const envNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  if (envNumber) fallback.contact.whatsapp = envNumber;
  return fallback;
}

/** Admin text if set, otherwise the built-in translation. */
export function pick(value: { en: string; ar: string }, locale: string, fallback: string): string {
  const text = (locale === 'ar' ? value.ar : value.en).trim();
  return text || fallback;
}
