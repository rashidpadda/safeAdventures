import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { LongForm } from '@/components/long-form';
import { LEGAL_PAGES, LEGAL_UPDATED, legalPage } from '@/content/pages/legal';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const page = legalPage(slug);
  if (!page) notFound();
  setRequestLocale(locale);
  const [t, l] = await Promise.all([getTranslations('legal'), getTranslations('longForm')]);
  const title = t(`${page.key}Title` as 'termsTitle');
  const updated = LEGAL_UPDATED
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
        new Date(`${LEGAL_UPDATED}T00:00:00Z`),
      )
    : null;
  return (
    <LongForm
      content={{
        title,
        sections: [{ id: 'text', paragraphs: [t(`${page.key}Body` as 'termsBody')] }],
      }}
      crumbs={[
        { label: l('home'), href: '/' },
        { label: l('legal'), href: `/legal/${LEGAL_PAGES[0].slug}` },
        { label: title },
      ]}
      siblings={LEGAL_PAGES.map((item) => ({
        href: `/legal/${item.slug}`,
        label: t(`${item.key}Title` as 'termsTitle'),
        current: item.slug === slug,
      }))}
      navTitle={l('legal')}
      updated={updated}
    />
  );
}
