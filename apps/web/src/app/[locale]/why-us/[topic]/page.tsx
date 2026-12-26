import { setRequestLocale } from 'next-intl/server';
import { notFound, redirect } from 'next/navigation';
import { WhyUsShell } from '@/components/why-us-shell';
import { isWhyUsTopic, WHY_US_REDIRECTS } from '@/content/pages/why-us';
import { text } from '@/lib/locale';
import { businessValue, licenceDetailsOf } from '@/lib/placeholders';
import { getSiteSettings } from '@/lib/site';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; topic: string }>;
}) {
  const { locale, topic } = await params;
  // Old addresses (`innovation`, `partners`) keep working.
  const moved = WHY_US_REDIRECTS[topic];
  if (moved) redirect(`/${locale}${moved}`);
  if (!isWhyUsTopic(topic)) notFound();
  setRequestLocale(locale);
  const settings = await getSiteSettings();
  return (
    <WhyUsShell
      topic={topic}
      hasWhatsApp={settings.contact.whatsapp.trim() !== ''}
      dtcm={licenceDetailsOf(settings.business, locale).dtcm}
      supportHours={businessValue(text(settings.business.supportHours, locale))}
    />
  );
}
