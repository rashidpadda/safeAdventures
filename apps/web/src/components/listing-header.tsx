import type { CurrencyCode } from '@safeadventures/shared';
import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/routing';
import { Price } from './price';

/**
 * Top band of the desert listing: breadcrumb, H1, lead and stats (different on phones), then the
 * chip row passed as `children`. Rating, review and guest figures are bracket placeholders until
 * the owner supplies provable numbers; the lowest price is read from the catalog.
 */
export function ListingHeader({
  title,
  lowestPriceMinor,
  currency,
  locale,
  children,
}: {
  title: string;
  /** Lowest "from" price among the listed products, AED minor units. */
  lowestPriceMinor?: number;
  currency: CurrencyCode;
  locale: string;
  /** The chip row. */
  children?: ReactNode;
}) {
  const t = useTranslations('category.header');
  const stat = 'text-2xl font-extrabold leading-none tracking-[-0.02em] text-ink';
  const label = 'mt-1.5 text-[13px] font-medium leading-normal text-ink-muted';
  return (
    <section className="border-b border-line bg-ivory">
      <div className="mx-auto max-w-[1320px] px-5 pb-0 pt-5 sm:px-10 lg:pb-10 lg:pt-10">
        <nav aria-label={t('breadcrumb')}>
          <ol className="flex gap-2 text-[12.5px] font-medium leading-none text-ink-muted lg:text-[13px]">
            <li>
              <Link
                href="/"
                className="inline-flex min-h-11 min-w-11 items-center hover:underline xl:min-h-0 xl:min-w-0"
              >
                {t('home')}
              </Link>
            </li>
            <li aria-hidden className="inline-flex items-center rtl:-scale-x-100">
              /
            </li>
            <li aria-current="page" className="inline-flex items-center text-ink">
              {title}
            </li>
          </ol>
        </nav>
        <div className="mt-2 flex flex-col justify-between gap-12 lg:mt-6 lg:flex-row lg:items-end">
          <div className="max-w-[720px]">
            <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-[-0.035em] text-ink [text-wrap:balance] lg:text-[52px] lg:leading-[1.06]">
              {t('h1')}
            </h1>
            <p className="mt-2.5 text-[15px] leading-normal text-ink-muted lg:hidden">
              {t('leadMobile')}
            </p>
            <p className="mt-3.5 hidden text-lg leading-relaxed text-ink-muted lg:block">
              {t('lead')}
            </p>
            <p
              data-placeholder="listing-rating"
              className="mt-3 flex items-center gap-1.5 text-[13.5px] font-bold leading-none text-ink lg:hidden"
            >
              <Star className="h-4 w-4 fill-amber text-amber" aria-hidden />
              {t('ratingLine')}
            </p>
          </div>
          <dl className="hidden flex-none gap-7 lg:flex">
            <div data-placeholder="listing-rating" className="flex flex-col">
              <dt className={label + ' order-2'}>{t('reviewsLabel')}</dt>
              <dd className={stat + ' order-1'}>{t('ratingValue')}</dd>
            </div>
            <div data-placeholder="listing-guests" className="flex flex-col">
              <dt className={label + ' order-2'}>{t('guestsLabel')}</dt>
              <dd className={stat + ' order-1'}>{t('guestsValue')}</dd>
            </div>
            {lowestPriceMinor ? (
              <div className="flex flex-col">
                <dt className={label + ' order-2'}>{t('lowestLabel')}</dt>
                <dd className={stat + ' order-1'}>
                  <Price amountMinor={lowestPriceMinor} currency={currency} locale={locale} trim />
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
        <div className="mt-5 pb-3.5 lg:mt-7 lg:pb-0">{children}</div>
      </div>
    </section>
  );
}
