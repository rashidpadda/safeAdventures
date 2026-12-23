'use client';

import { ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { Localized } from '@safeadventures/shared';
import { ADVENTURES, PACKAGES, type Adventure, type Booking } from '@/content/desert';
import { Price } from '@/components/price';
import { useSiteSettings, WhatsAppLink } from '@/components/site-settings';
import { Link } from '@/i18n/routing';
import { AdventureTile } from './adventure-tile';
import { SectionHeading } from './heading';
import { productHref, type PriceProps } from './types';

/** One card as shown: built-in adventures with the admin's changes, then extra ones from the admin. */
interface AdventureView {
  key: string;
  group: Adventure['group'];
  family: boolean;
  thrill: number;
  image: string;
  video?: string;
  name: string;
  desc: string;
  duration: string | null;
  booking: Booking;
}

function useAdventures(): AdventureView[] {
  const t = useTranslations('landing.adventures');
  const locale = useLocale();
  const { home } = useSiteSettings();
  const pick = (value: Localized) => (locale === 'ar' ? value.ar : value.en) || value.en;
  const builtIn = ADVENTURES.flatMap((item): AdventureView[] => {
    const change = home.adventures[item.key];
    if (change?.hidden) return [];
    return [
      {
        key: item.key,
        group: item.group,
        family: item.family,
        thrill: change?.thrill ?? item.thrill,
        image: change?.image || item.image,
        // A replaced photo would not match the built-in hover clip.
        video: change?.image ? undefined : item.video,
        name: t(`items.${item.key}.name`),
        desc: t(`items.${item.key}.desc`),
        duration: item.hasDuration ? t(`items.${item.key}.duration`) : null,
        booking: change?.productSlug ? { kind: 'product', slug: change.productSlug } : item.booking,
      },
    ];
  });
  const extra = home.customAdventures.map((item): AdventureView => ({
    key: `extra-${item.id}`,
    group: item.group,
    family: item.family,
    thrill: item.thrill,
    image: item.image,
    name: pick(item.name),
    desc: pick(item.desc),
    duration: pick(item.duration) || null,
    booking: item.productSlug ? { kind: 'product', slug: item.productSlug } : { kind: 'request' },
  }));
  return [...builtIn, ...extra];
}

/** Experiences shown in the mosaic first, in board order. The rest open under "See all". */
const FEATURED = [
  'duneBashing',
  'camel',
  'quad',
  'sandboarding',
  'fireShow',
  'falconry',
  'stargazing',
  'henna',
  'balloon',
];
/** Desktop grid placement per featured tile (12 columns, 290px rows). */
const SPAN: Record<string, string> = {
  duneBashing: 'lg:col-span-5 lg:row-span-2',
  camel: 'lg:col-span-4',
  quad: 'lg:col-span-3',
  sandboarding: 'lg:col-span-3',
  fireShow: 'lg:col-span-4',
  falconry: 'lg:col-span-3',
  stargazing: 'lg:col-span-3',
  henna: 'lg:col-span-3',
  balloon: 'lg:col-span-3 max-lg:col-span-2',
};

export function LandingAdventures({ prices, currency }: PriceProps) {
  const t = useTranslations('home.adventures');
  const a = useTranslations('landing.adventures');
  const pk = useTranslations('landing.packages.items');
  const locale = useLocale();
  const items = useAdventures();
  const [all, setAll] = useState(false);

  const featured = FEATURED.flatMap((key) => items.find((entry) => entry.key === key) ?? []);
  const rest = items.filter((entry) => !featured.includes(entry));
  const packageName = (slug: string) => {
    const pkg = PACKAGES.find((item) => item.slug === slug);
    return pkg ? pk(`${pkg.key}.name`) : null;
  };

  /** Label from real data only: package it is part of, a separate price, or "on request". */
  const labelOf = (booking: Booking): ReactNode => {
    if (booking.kind === 'included') return t('inPackage', { name: pk(`${booking.pkg}.name`) });
    if (booking.kind === 'product') {
      const own = packageName(booking.slug);
      if (own) return t('inPackage', { name: own });
      const price = prices[booking.slug];
      return price ? (
        <>
          {t('separately')} {'\u00b7'}{' '}
          <Price
            amountMinor={price}
            currency={currency}
            locale={locale}
            className="whitespace-nowrap"
            trim
          />
        </>
      ) : (
        t('separately')
      );
    }
    return a('request');
  };

  const tile = (entry: AdventureView, index: number, big: boolean) => {
    const { booking } = entry;
    const href = booking.kind === 'request' ? null : productHref(booking.slug);
    return (
      <AdventureTile
        key={entry.key}
        image={entry.image}
        name={entry.name}
        label={labelOf(booking)}
        big={big}
        className={big || index < FEATURED.length ? SPAN[entry.key] : undefined}
        render={(inner, className) =>
          href ? (
            <Link href={href} className={className}>
              {inner}
            </Link>
          ) : (
            <WhatsAppLink message={a('askMessage', { name: entry.name })} className={className}>
              {inner}
            </WhatsAppLink>
          )
        }
      />
    );
  };

  return (
    <section
      id="adventures"
      aria-labelledby="adventures-title"
      className="bg-ink-deep py-16 text-white sm:py-24 lg:py-[120px]"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          {/* Both counts come from the data, never hard-coded. */}
          <SectionHeading
            id="adventures-title"
            dark
            kicker={t('kicker')}
            title={t('title', { count: items.length, ways: PACKAGES.length })}
          />
          <button
            type="button"
            aria-expanded={all}
            aria-controls="adventures-more"
            onClick={() => setAll((v) => !v)}
            className="inline-flex h-12 shrink-0 items-center gap-3 self-start rounded-[14px] border border-white/30 px-6 text-sm font-bold transition-colors hover:bg-white/10"
          >
            {all ? t('fewer') : t('seeAll', { count: items.length })}
            <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
          </button>
        </div>
        <p className="mt-3.5 text-[15px] leading-[1.7] text-white/75 lg:hidden">{t('lead')}</p>
        <ul
          aria-label={t('chipsLabel')}
          className="mt-7 grid grid-cols-2 gap-3 lg:mt-16 lg:auto-rows-[290px] lg:grid-cols-12 lg:gap-5"
        >
          {featured.map((entry, i) => (
            <li key={entry.key} className={cn('contents')}>
              {tile(entry, i, entry.key === 'duneBashing')}
            </li>
          ))}
        </ul>
        {all ? (
          <ul
            id="adventures-more"
            className="mt-3 grid grid-cols-2 gap-3 lg:mt-5 lg:auto-rows-[290px] lg:grid-cols-4 lg:gap-5"
          >
            {rest.map((entry, i) => (
              <li key={entry.key} className="contents">
                {tile(entry, FEATURED.length + i, false)}
              </li>
            ))}
          </ul>
        ) : (
          <span id="adventures-more" hidden />
        )}
      </div>
    </section>
  );
}
