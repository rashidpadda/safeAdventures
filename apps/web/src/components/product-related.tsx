import type { CurrencyCode } from '@safeadventures/shared';
import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import type { Card } from '@/lib/catalog';
import { text } from '@/lib/locale';
import { ExperiencePhoto } from './experience-photo';
import { Price } from './price';

/**
 * "More safaris you might like": simple cards (photo, title, from price), three from `md`, two on
 * phones, with a link to the whole category on desktop. Items come from the product's related list.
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
          <li key={item.slug} className={index === 2 ? 'hidden md:block' : undefined}>
            <Link
              href={`/${item.categorySlug}/${item.slug}`}
              className="group block overflow-hidden rounded-2xl bg-surface shadow-card transition-shadow hover:shadow-[0_0_0_1px_var(--line),0_24px_44px_-22px_rgba(16,42,44,0.35)]"
            >
              <span className="relative block aspect-[16/10] bg-ink">
                <ExperiencePhoto
                  kind={item.imageKey}
                  title=""
                  sizes="(min-width:768px) 33vw, 100vw"
                />
              </span>
              <span className="block p-5">
                <span className="block text-lg font-bold leading-snug text-ink group-hover:underline">
                  {text(item.title, locale)}
                </span>
                <span className="mt-2 block text-sm text-ink-muted">
                  {t('from')}{' '}
                  <Price
                    amountMinor={item.fromPriceMinor}
                    currency={currency}
                    locale={locale}
                    className="font-extrabold text-ink"
                    trim
                  />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
