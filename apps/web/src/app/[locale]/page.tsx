import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LandingAdventures } from '@/components/landing/adventures';
import { LandingCta } from '@/components/landing/cta';
import { LandingFaq } from '@/components/landing/faq';
import { LandingHero } from '@/components/landing/hero';
import { LandingPackages } from '@/components/landing/packages';
import { LandingReviews } from '@/components/landing/reviews';
import { LandingTimeline } from '@/components/landing/timeline';
import { LandingSafety } from '@/components/landing/trust';
import { LandingTrustStrip } from '@/components/landing/trust-strip';
import type { PriceMap } from '@/components/landing/types';
import { apiGet, sampleCards, type Card } from '@/lib/catalog';
import { currentCurrency } from '@/lib/currency';
import { getSiteSettings, pick } from '@/lib/site';

/** Live desert prices. If the API cannot be reached, the built-in catalog keeps the page complete. */
async function desertPrices(): Promise<PriceMap> {
  const live = await apiGet<{ items: Card[] }>(
    '/v1/catalog/products?category=desert-safaris&pageSize=60',
  );
  const items =
    live?.items ?? sampleCards().filter((item) => item.categorySlug === 'desert-safaris');
  return Object.fromEntries(items.map((item) => [item.slug, item.fromPriceMinor]));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    title: t('title'),
    description: t('description'),
    alternates: {
      canonical: `/${locale}`,
      languages: { en: '/en', ar: '/ar' },
    },
  };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home.hero');
  const [prices, settings, currency] = await Promise.all([
    desertPrices(),
    getSiteSettings(),
    currentCurrency(),
  ]);
  const on = settings.sections;
  const priceProps = { prices, currency };
  return (
    <>
      <LandingHero
        title={pick(settings.hero.title, locale, t('title'))}
        subtitle={pick(settings.hero.body, locale, t('subtitle'))}
        {...priceProps}
      />
      <LandingTrustStrip />
      {on.packages ? <LandingPackages {...priceProps} /> : null}
      {on.adventures ? <LandingAdventures {...priceProps} /> : null}
      {on.timeline ? <LandingTimeline /> : null}
      {on.testimonials ? <LandingReviews /> : null}
      {on.safety ? <LandingSafety /> : null}
      {on.faq ? <LandingFaq /> : null}
      {on.cta ? <LandingCta /> : null}
    </>
  );
}
