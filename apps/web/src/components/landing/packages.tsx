'use client';

import { useTranslations } from 'next-intl';
import { PACKAGES } from '@/content/desert';
import { useSiteSettings } from '@/components/site-settings';
import { SectionHeading } from './heading';
import { PackageFilters, type PackageItem } from './package-filters';
import type { PriceProps } from './types';

/** Home "Safari packages": built-in packages with admin changes, live catalog prices, filter chips. */
export function LandingPackages({ prices, currency }: PriceProps) {
  const t = useTranslations('home.packages');
  const pk = useTranslations('landing.packages.items');
  const { home } = useSiteSettings();
  const packages: PackageItem[] = PACKAGES.flatMap((pkg) => {
    const change = home.packages[pkg.key];
    if (change?.hidden) return [];
    const slug = change?.productSlug || pkg.slug;
    return [
      {
        key: pkg.key,
        slug,
        name: pk(`${pkg.key}.name`),
        image: change?.image || pkg.image,
        popular: change?.popular ?? pkg.popular ?? false,
        meta: [pk(`${pkg.key}.pickup`), pk(`${pkg.key}.duration`)],
        includes: Object.values(pk.raw(`${pkg.key}.includes`) as Record<string, string>),
        audiences: pkg.audiences,
        priceMinor: prices[slug],
      },
    ];
  });
  return (
    <section id="packages" aria-labelledby="packages-title" className="bg-ivory py-14 sm:py-20">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-10">
        <SectionHeading
          id="packages-title"
          kicker={t('kicker')}
          title={t('title', { count: packages.length })}
          lead={t('lead')}
        />
        <PackageFilters packages={packages} currency={currency} />
      </div>
    </section>
  );
}
