'use client';

import { Clock3, MessageCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import type { Localized } from '@safeadventures/shared';
import { ADVENTURES, type Adventure, type Booking } from '@/content/desert';
import { Price } from '@/components/price';
import { useSiteSettings, WhatsAppLink } from '@/components/site-settings';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { AdventureChip } from './adventure-chip';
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

export function LandingAdventures({ prices, currency }: PriceProps) {
  const t = useTranslations('home.adventures');
  const a = useTranslations('landing.adventures');
  const pk = useTranslations('landing.packages.items');
  const locale = useLocale();
  const items = useAdventures();
  const [selected, setSelected] = useState<string | null>(null);
  const item = items.find((entry) => entry.key === selected) ?? null;
  const booking = item?.booking;
  const price = booking?.kind === 'product' ? prices[booking.slug] : undefined;
  return (
    <section
      id="adventures"
      aria-labelledby="adventures-title"
      className="bg-surface py-14 sm:py-20"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-10">
        {/* The count comes from the data, never hard-coded. */}
        <SectionHeading
          id="adventures-title"
          kicker={t('kicker')}
          title={t('title', { count: items.length })}
          lead={t('lead')}
        />
        <ul className="mt-8 flex flex-wrap gap-2" aria-label={t('chipsLabel')}>
          {items.map((entry) => (
            <li key={entry.key}>
              <AdventureChip
                label={entry.name}
                selected={selected === entry.key}
                controls="adventure-detail"
                onSelect={() => setSelected(selected === entry.key ? null : entry.key)}
              />
            </li>
          ))}
        </ul>
        <div
          id="adventure-detail"
          aria-live="polite"
          className="mt-6 rounded-2xl bg-ivory p-5 shadow-card sm:p-6"
        >
          {item && booking ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h3 className="text-xl font-bold text-ink">{item.name}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-ink-muted">{item.desc}</p>
                {item.duration ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-teal">
                    <Clock3 className="h-3.5 w-3.5" aria-hidden />
                    {item.duration}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-col gap-3 sm:items-end">
                {booking.kind === 'included' ? (
                  <>
                    <p className="text-sm font-semibold text-ink">
                      {a('included', { name: pk(`${booking.pkg}.name`) })}
                    </p>
                    <Button asChild size="sm">
                      <Link href={productHref(booking.slug)}>{t('seePackage')}</Link>
                    </Button>
                  </>
                ) : booking.kind === 'product' ? (
                  <>
                    {price ? (
                      <p className="text-sm font-semibold text-ink-muted">
                        {a('from')}{' '}
                        <Price
                          amountMinor={price}
                          currency={currency}
                          locale={locale}
                          className="text-lg font-extrabold text-ink"
                        />
                      </p>
                    ) : null}
                    <Button asChild size="sm">
                      <Link href={productHref(booking.slug)}>{a('book')}</Link>
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-semibold text-ink-muted">{a('request')}</p>
                    <Button asChild variant="whatsapp" size="sm">
                      <WhatsAppLink message={a('askMessage', { name: item.name })}>
                        <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
                        {a('ask')}
                      </WhatsAppLink>
                    </Button>
                  </>
                )}
              </div>
            </div>
          ) : (
            <p className="text-[15px] font-medium text-ink-muted">{t('hint')}</p>
          )}
        </div>
      </div>
    </section>
  );
}
