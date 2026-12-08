import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

const pages = {
  terms: 'terms',
  privacy: 'privacy',
  cookies: 'cookies',
  cancellation: 'cancellation',
  guidelines: 'guidelines',
} as const;

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!(slug in pages)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('legal');
  const key = pages[slug as keyof typeof pages];
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm text-ink-muted">{t('counsel')}</p>
      <h1 className="mt-3 font-display text-5xl">{t(`${key}Title` as 'termsTitle')}</h1>
      <p className="mt-6 text-lg leading-8">{t(`${key}Body` as 'termsBody')}</p>
    </article>
  );
}
