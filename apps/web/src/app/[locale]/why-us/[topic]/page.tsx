import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

const topics = ['safety', 'culture', 'nature', 'innovation', 'partners'] as const;

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; topic: string }>;
}) {
  const { locale, topic } = await params;
  if (!topics.includes(topic as (typeof topics)[number])) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('why');
  const key = topic as (typeof topics)[number];
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm uppercase tracking-wide text-brand-500">{t('title')}</p>
      <h1 className="mt-2 font-display text-5xl">{t(key)}</h1>
      <p className="mt-6 text-lg leading-8">{t(`${key}Body` as 'safetyBody')}</p>
    </article>
  );
}
