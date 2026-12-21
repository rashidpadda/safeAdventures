'use client';

import type { CurrencyCode } from '@safeadventures/shared';
import { Share2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link } from '@/i18n/routing';
import { AccountShell, useMaybeAccount } from './account-shell';
import { PackageCard } from './package-card';
import { Button } from './ui/button';

interface WishProduct {
  slug: string;
  categorySlug: string;
  title: { en: string; ar: string };
  imageKey?: string;
  durationMinutes?: number;
  fromPriceMinor?: number;
  ratingAvg?: number;
  ratingCount?: number;
}

const SLUG = /^[a-z0-9-]{1,80}$/;

function readSaved(): string[] {
  try {
    return JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]') as string[];
  } catch {
    return [];
  }
}

function Content({ products }: { products: WishProduct[] }) {
  const t = useTranslations('wishlistPage');
  const card = useTranslations('category.card');
  const locale = useLocale();
  const account = useMaybeAccount();
  const [slugs, setSlugs] = useState<string[]>([]);
  const [shared, setShared] = useState(false);
  const [copied, setCopied] = useState(false);

  // Read after mount: a shared link (?ids=) shows that list read-only, otherwise this device's list.
  useEffect(() => {
    const ids = new URLSearchParams(window.location.search).get('ids');
    if (ids) {
      setShared(true);
      setSlugs(
        ids
          .split(',')
          .filter((id) => SLUG.test(id))
          .slice(0, 24),
      );
      return;
    }
    const sync = () => setSlugs(readSaved());
    sync();
    window.addEventListener('sa-wishlist', sync);
    return () => window.removeEventListener('sa-wishlist', sync);
  }, []);

  const saved = slugs.flatMap((slug) => products.filter((p) => p.slug === slug));

  async function share() {
    const url = `${window.location.origin}/${locale}/wishlist?ids=${slugs.join(',')}`;
    try {
      if (navigator.share) {
        await navigator.share({ url, title: t('shareTitle') });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // The visitor closed the share sheet, or copying is not allowed: nothing to report.
    }
  }

  const text = (value: { en: string; ar: string }) => (locale === 'ar' ? value.ar : value.en);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-terracotta-deep rtl:tracking-normal">
            {shared ? t('sharedKicker') : t('kicker')}
          </p>
          <h1 className="mt-2 text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink lg:text-[40px]">
            {shared ? t('sharedTitle') : t('title')}
          </h1>
          <p className="mt-2 text-[15px] text-ink-muted">{t('count', { count: saved.length })}</p>
        </div>
        {!shared && saved.length > 0 ? (
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => void share()}
              className="h-12 gap-2 bg-stone text-ink hover:bg-line"
            >
              <Share2 className="h-4 w-4" aria-hidden />
              {t('share')}
            </Button>
            {copied ? (
              <p role="status" className="text-sm font-medium text-success">
                {t('copied')}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      {saved.length === 0 ? (
        <div className="mt-6 rounded-3xl bg-surface p-8 text-center shadow-card ring-1 ring-line">
          <p className="text-lg font-extrabold text-ink">{t('emptyTitle')}</p>
          <p className="mt-1.5 text-[15px] text-ink-muted">{t('emptyText')}</p>
          <Button asChild className="mt-5 h-12">
            <Link href="/desert-safaris">{t('browse')}</Link>
          </Button>
        </div>
      ) : (
        <ul className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {saved.map((item) => (
            <li key={item.slug} className="min-w-0">
              <PackageCard
                stacked
                href={`/${item.categorySlug}/${item.slug}`}
                name={text(item.title)}
                image={item.imageKey ?? 'dune-bashing'}
                meta={
                  item.durationMinutes
                    ? [
                        item.durationMinutes < 60
                          ? card('mins', { value: item.durationMinutes })
                          : card('hrs', {
                              value: Math.round((item.durationMinutes / 60) * 10) / 10,
                            }),
                      ]
                    : []
                }
                includes={[]}
                priceMinor={item.fromPriceMinor}
                currency={'AED' as CurrencyCode}
                locale={locale}
                fromLabel={card('from')}
                vatLabel={card('vat')}
                ctaLabel={card('check')}
                rating={
                  item.ratingCount && item.ratingAvg
                    ? {
                        value: item.ratingAvg.toFixed(1),
                        reviews: card('reviews', { count: item.ratingCount }),
                      }
                    : undefined
                }
                wish={
                  shared ? undefined : { slug: item.slug, save: card('save'), saved: card('saved') }
                }
              />
            </li>
          ))}
        </ul>
      )}

      {!account ? (
        <div className="mt-10 rounded-3xl bg-peach p-6 lg:flex lg:items-center lg:justify-between lg:gap-8">
          <div>
            <p className="text-base font-extrabold text-ink">{t('noteTitle')}</p>
            <p className="mt-1.5 max-w-[60ch] text-[15px] leading-relaxed text-ink-muted">
              {t('noteText')}
            </p>
          </div>
          <Button asChild className="mt-4 h-12 lg:mt-0">
            <Link href="/desert-safaris">{t('browse')}</Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function WishlistView({ products }: { products: WishProduct[] }) {
  return (
    <AccountShell page="wishlist">
      <div className="mx-auto max-w-[1320px] px-0 py-0">
        <WishlistFrameContent products={products} />
      </div>
    </AccountShell>
  );
}

/** Logged out the page has no frame, so it brings its own page padding. */
function WishlistFrameContent({ products }: { products: WishProduct[] }) {
  const account = useMaybeAccount();
  return account ? (
    <Content products={products} />
  ) : (
    <div className="mx-auto max-w-[1320px] px-5 pb-16 pt-8 sm:px-10 lg:pt-12">
      <Content products={products} />
    </div>
  );
}
