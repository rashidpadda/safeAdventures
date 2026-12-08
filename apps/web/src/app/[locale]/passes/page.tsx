import { getTranslations, setRequestLocale } from 'next-intl/server';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('passes');
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-5xl">{t('title')}</h1>
      <p className="mt-4 text-lg text-ink-muted">{t('lead')}</p>
    </article>
  );
}
