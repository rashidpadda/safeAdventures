import type { CurrencyCode } from '@safeadventures/shared';
import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import type { Card } from '@/lib/catalog';
import { text } from '@/lib/locale';
import { PackageCard } from './package-card';

/**
 * "More safaris you might like": the shared package card, three from `md`, two on phones, with a
 * link to the whole category on desktop. Items come from the product's related list. No ratings
 * here while they are unconfirmed seed values.
 */
export async function ProductRelated({
  items,
  categorySlug,
  locale,
  currency,
}: {
  items: readonly Card[];
  categorySlug: string;
  locale: string;
  currency: CurrencyCode;
}) {
  const t = await getTranslations('product.relatedBlock');
  const card = await getTranslations('category.card');
  if (!items.length) return null;
  return (
    <section id="related" aria-labelledby="related-title" className="mt-16 scroll-mt-32 lg:mt-24">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2
          id="related-title"
          className="text-[26px] font-extrabold leading-[1.15] tracking-[-0.025em] text-ink lg:text-4xl"
        >
          {t('title')}
        </h2>
        <Link
          href={`/${categorySlug}`}
          className="hidden min-h-11 items-center gap-2 text-[15px] font-bold text-terracotta-deep hover:underline lg:inline-flex"
        >
          {t('all')}
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
        </Link>
      </div>
      <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:gap-6">
        {items.slice(0, 3).map((item, index) => (
          <li key={item.slug} className={index === 2 ? 'hidden min-w-0 md:block' : 'min-w-0'}>
            <PackageCard
              stacked
              href={`/${item.categorySlug}/${item.slug}`}
              name={text(item.title, locale)}
              image={item.imageKey}
              meta={
                item.durationMinutes < 60
                  ? [card('mins', { value: item.durationMinutes })]
                  : [card('hrs', { value: Math.round((item.durationMinutes / 60) * 10) / 10 })]
              }
              includes={[]}
              priceMinor={item.fromPriceMinor}
              currency={currency}
              locale={locale}
              fromLabel={card('from')}
              vatLabel={card('vat')}
              ctaLabel={card('check')}
              wish={{ slug: item.slug, save: card('save'), saved: card('saved') }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
