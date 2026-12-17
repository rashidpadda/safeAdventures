import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LandingAdventures } from '@/components/landing/adventures';
import { LandingCta } from '@/components/landing/cta';
import { LandingGallery } from '@/components/landing/gallery';
import { LandingHero } from '@/components/landing/hero';
import { LandingIntro } from '@/components/landing/intro';
import { LandingPackages } from '@/components/landing/packages';
import { LandingShowcase } from '@/components/landing/showcase';
import { LandingTimeline } from '@/components/landing/timeline';
import { LandingFaq, LandingSafety, LandingTestimonials } from '@/components/landing/trust';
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

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('landing.hero');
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
      {on.intro ? <LandingIntro /> : null}
      {on.adventures ? <LandingAdventures {...priceProps} /> : null}
      {on.packages ? <LandingPackages {...priceProps} /> : null}
      {on.timeline ? <LandingTimeline /> : null}
      {on.showcase ? <LandingShowcase /> : null}
      {on.gallery ? <LandingGallery /> : null}
      {on.safety ? <LandingSafety /> : null}
      {on.testimonials ? <LandingTestimonials /> : null}
      {on.faq ? <LandingFaq /> : null}
      {on.cta ? <LandingCta /> : null}
    </>
  );
}
