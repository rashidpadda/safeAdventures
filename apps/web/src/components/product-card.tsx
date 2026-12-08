import { CURRENCIES, type CurrencyCode } from '@safeadventures/shared';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import type { Card } from '@/lib/catalog';
import { text } from '@/lib/locale';
import { ExperienceArt } from './experience-art';
import { Price } from './price';
import { Button } from './ui/button';

export function ProductCard({
  product,
  locale,
  currency,
}: {
  product: Card;
  locale: string;
  currency: CurrencyCode;
}) {
  const t = useTranslations('card');
  const hours = Math.max(1, Math.round(product.durationMinutes / 60));
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-3xl border border-sand-300 bg-white shadow-card">
      <Link
        href={`/${product.categorySlug}/${product.slug}`}
        className="relative block aspect-[16/10] overflow-hidden"
      >
        <ExperienceArt kind={product.imageKey} title={text(product.title, locale)} />
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <p className="text-sm text-ink-muted">
          {text(product.categoryName, locale)} · {text(product.cityName, locale)} ·{' '}
          {t('hours', { hours })}
        </p>
        <h3 className="font-display text-2xl leading-tight text-ink">
          <Link href={`/${product.categorySlug}/${product.slug}`}>
            {text(product.title, locale)}
          </Link>
        </h3>
        <div className="flex flex-wrap gap-2">
          {product.badges.map((badge) => (
            <span
              key={badge}
              className="rounded-full bg-accent px-3 py-1 text-sm font-semibold text-ink"
            >
              {t(badge as 'bestseller')}
            </span>
          ))}
        </div>
        <p className="text-sm text-ink-muted">
          {t('reviews', { count: product.ratingCount })} · {product.ratingAvg.toFixed(1)}
        </p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-2">
          <p className="text-ink">
            <span className="block text-xs uppercase tracking-wide text-ink-muted">
              {t('from')}
            </span>
            <Price
              amountMinor={product.fromPriceMinor}
              currency={currency}
              locale={locale}
              className="text-xl font-semibold"
            />
          </p>
          <Button asChild variant="cta" size="sm">
            <Link href={`/${product.categorySlug}/${product.slug}`}>{t('book')}</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

export const currencyCodes = CURRENCIES;
