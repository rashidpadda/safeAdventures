import {
  defaultBusinessSettings,
  defaultSiteSettings,
  mergeSiteSettings,
  type PublicSiteSettings,
} from '@safeadventures/shared';
import { apiGet } from './catalog';

/** Site settings from the admin, with built-in defaults when the API is unreachable. */
export async function getSiteSettings(): Promise<PublicSiteSettings> {
  const live = await apiGet<PublicSiteSettings>('/v1/site/settings');
  const business = live?.business ?? defaultBusinessSettings();
  if (live) return { ...mergeSiteSettings(live), business };
  const fallback = { ...defaultSiteSettings(), business };
  const envNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  if (envNumber) fallback.contact.whatsapp = envNumber;
  return fallback;
}

/** Admin text if set, otherwise the built-in translation. */
export function pick(value: { en: string; ar: string }, locale: string, fallback: string): string {
  const text = (locale === 'ar' ? value.ar : value.en).trim();
  return text || fallback;
}
