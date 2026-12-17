'use client';

import { ArrowRight } from 'lucide-react';
import type { CurrencyCode } from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { PackageCard } from '@/components/package-card';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import {
  availableAudiences,
  filterPackages,
  sortPackages,
  type AudienceFilter,
  type PackageSort,
} from '@/lib/package-filters';
import { AUDIENCES } from '@/content/desert';
import { productHref } from './types';

export interface PackageItem {
  key: string;
  slug: string;
  name: string;
  image: string;
  popular: boolean;
  meta: string[];
  includes: string[];
  audiences: readonly string[];
  priceMinor?: number;
}

/** "Who is coming?" chips, sort select, result count and the package grid. All client side. */
export function PackageFilters({
  packages,
  currency,
}: {
  packages: PackageItem[];
  currency: CurrencyCode;
}) {
  const t = useTranslations('home.packages');
  const locale = useLocale();
  const [audience, setAudience] = useState<AudienceFilter>('all');
  const [sort, setSort] = useState<PackageSort>('popular');
  const chips = useMemo(() => availableAudiences(packages, AUDIENCES), [packages]);
  const visible = useMemo(
    () => sortPackages(filterPackages(packages, audience), sort),
    [packages, audience, sort],
  );
  const chipClass = (active: boolean) =>
    cn(
      'inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors',
      active
        ? 'border-ink bg-ink text-white'
        : 'border-line-strong bg-transparent text-ink hover:bg-stone',
    );
  return (
    <div>
      <p className="mt-7 text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted rtl:tracking-normal">
        {t('who')}
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div
          role="group"
          aria-label={t('who')}
          className="no-scrollbar -mx-5 flex max-w-[100vw] gap-2 overflow-x-auto px-5 sm:mx-0 sm:max-w-full sm:flex-wrap sm:overflow-visible sm:px-0"
        >
          {(['all', ...chips] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={audience === value}
              onClick={() => setAudience(value)}
              className={chipClass(audience === value)}
            >
              {t(`audience.${value}`)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <label htmlFor="package-sort" className="text-sm font-semibold text-ink-muted">
            {t('sort')}
          </label>
          <select
            id="package-sort"
            value={sort}
            onChange={(event) => setSort(event.target.value as PackageSort)}
            className="h-11 rounded-xl border border-line bg-surface px-3 text-base font-semibold text-ink"
          >
            <option value="popular">{t('sortPopular')}</option>
            <option value="priceAsc">{t('sortPriceAsc')}</option>
            <option value="priceDesc">{t('sortPriceDesc')}</option>
          </select>
        </div>
      </div>
      <p
        className="mt-5 text-sm font-semibold text-ink-muted"
        aria-live="polite"
        data-testid="package-count"
      >
        {t('count', { count: visible.length })}
      </p>
      {visible.length ? (
        <ul className="mt-4 grid gap-3.5 md:gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((pkg) => (
            <li key={pkg.key} className="min-w-0">
              <PackageCard
                href={productHref(pkg.slug)}
                name={pkg.name}
                image={pkg.image}
                badge={pkg.popular ? t('popular') : undefined}
                meta={pkg.meta}
                includes={pkg.includes}
                moreIncluded={(count) => t('more', { count })}
                priceMinor={pkg.priceMinor}
                currency={currency}
                locale={locale}
                fromLabel={t('from')}
                vatLabel={t('vatIncluded')}
                ctaLabel={t('check')}
                wish={{ slug: pkg.slug, save: t('save'), saved: t('saved') }}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 rounded-2xl bg-stone p-6 text-ink-muted">{t('empty')}</p>
      )}
      <div className="mt-8 flex justify-center sm:mt-10">
        <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
          <Link href="/desert-safaris">
            {t('compare')}
            <ArrowRight className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
          </Link>
        </Button>
      </div>
    </div>
  );
}
