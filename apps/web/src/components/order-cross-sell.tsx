'use client';

import type { CurrencyCode } from '@safeadventures/shared';
import { ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link } from '@/i18n/routing';
import type { Card } from '@/lib/catalog';
import { text } from '@/lib/locale';
import { PackageCard } from './package-card';
import type { OrderData } from './order-view';

/**
 * "More safaris you might like": up to three catalog products that are not in the order, in
 * catalog order, as the listing's package cards. Desktop only (hidden below md, as on the board).
 * The neutral title replaces the board's "Guests who booked these also loved", which no data backs.
 * Nothing is shown if the catalog cannot be read.
 */
export function OrderCrossSell({ order }: { order: OrderData }) {
  const t = useTranslations('order.cross');
  const card = useTranslations('category.card');
  const locale = useLocale();
  const [items, setItems] = useState<Card[]>([]);
  const category = order.items[0]?.categorySlug ?? 'desert-safaris';
  const booked = order.items.map((item) => item.productSlug).join(',');

  useEffect(() => {
    void fetch(`/v1/catalog/products?category=${category}&pageSize=12`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { items?: Card[] } | null) => {
        const taken = new Set(booked.split(','));
        setItems((data?.items ?? []).filter((item) => !taken.has(item.slug)).slice(0, 3));
      })
      .catch(() => undefined);
  }, [category, booked]);

  if (!items.length) return null;
  return (
    <section aria-labelledby="cross-title" className="mt-16 hidden md:block">
      <p className="text-xs font-bold uppercase tracking-[0.1em] text-terracotta-deep rtl:tracking-normal">
        {t('kicker')}
      </p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h2
          id="cross-title"
          className="text-3xl font-extrabold tracking-tight text-ink lg:text-4xl"
        >
          {t('title')}
        </h2>
        <Link
          href={`/${category}`}
          className="inline-flex min-h-11 items-center gap-2 text-[15px] font-bold text-terracotta-deep hover:underline"
        >
          {t('all')}
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
        </Link>
      </div>
      <ul className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.slug} className="min-w-0">
            <PackageCard
              stacked
              href={`/${item.categorySlug}/${item.slug}`}
              name={text(item.title, locale)}
              image={item.imageKey}
              meta={[
                item.durationMinutes < 60
                  ? card('mins', { value: item.durationMinutes })
                  : card('hrs', { value: Math.round((item.durationMinutes / 60) * 10) / 10 }),
              ]}
              includes={[]}
              priceMinor={item.fromPriceMinor}
              currency={'AED' as CurrencyCode}
              locale={locale}
              fromLabel={card('from')}
              vatLabel={card('vat')}
              ctaLabel={card('check')}
              rating={
                item.ratingCount > 0
                  ? {
                      value: item.ratingAvg.toFixed(1),
                      reviews: card('reviews', { count: item.ratingCount }),
                    }
                  : undefined
              }
              wish={{ slug: item.slug, save: card('save'), saved: card('saved') }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
