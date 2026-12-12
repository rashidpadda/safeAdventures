import { getRequestConfig } from 'next-intl/server';
import { getSiteSettings } from '@/lib/site';
import { applyTextOverrides } from '@/lib/text-overrides';
import { routing } from './routing';

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale;
  if (!locale || !routing.locales.includes(locale as 'en' | 'ar')) locale = routing.defaultLocale;
  const [messages, settings] = await Promise.all([
    import(`../../messages/${locale}.json`).then((module) => module.default),
    getSiteSettings(),
  ]);
  return {
    locale,
    // Wording edited in the admin replaces the built-in text.
    messages: applyTextOverrides(messages, settings.text, locale),
  };
});
