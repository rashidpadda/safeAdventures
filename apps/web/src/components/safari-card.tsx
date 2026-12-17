import type { CurrencyCode } from '@safeadventures/shared';
import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import type { Card } from '@/lib/catalog';
import { text } from '@/lib/locale';
import { ExperiencePhoto } from './experience-photo';
import { Price } from './price';
import { Button } from './ui/button';

/** Desert card: label on the photo, "from" price, what the price buys, and chips for what is included. */
export function SafariCard({
  product,
  locale,
  currency,
}: {
  product: Card;
  locale: string;
  currency: CurrencyCode;
}) {
  const t = useTranslations('card');
  const safari = product.safari;
  if (!safari) return null;
  const href = `/${product.categorySlug}/${product.slug}`;
  const title = text(product.title, locale);
  return (
    <article className="gold-hover flex h-full flex-col rounded-[2rem] border border-sand-300 bg-surface p-2.5 shadow-card transition hover:-translate-y-0.5 hover:border-gold hover:shadow-glow">
      <Link
        href={href}
        className="group relative block aspect-square overflow-hidden rounded-3xl bg-brand-700 sm:aspect-[4/3.6]"
      >
        <ExperiencePhoto
          kind={product.imageKey}
          title={title}
          className="transition duration-500 group-hover:scale-105"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-jet/45 via-transparent to-jet/15"
        />
        {safari.label ? (
          <span className="absolute start-3 top-3 rounded-lg bg-gold px-3 py-1.5 text-sm font-semibold text-jet shadow">
            {text(safari.label, locale)}
          </span>
        ) : null}
      </Link>
      <div className="flex flex-1 flex-col px-3 pb-3 pt-4">
        <h3 className="font-display text-xl leading-snug text-ink">
          <Link href={href} className="hover:text-gold-dark">
            {title}
          </Link>
        </h3>
        {product.ratingCount > 0 ? (
          <p className="mt-1 inline-flex items-center gap-1 text-sm text-ink-muted">
            <Star className="h-4 w-4 fill-gold text-gold" aria-hidden />
            {product.ratingAvg.toFixed(1)} ({t('reviews', { count: product.ratingCount })})
          </p>
        ) : null}
        <p className="mt-3 text-sm text-ink-muted">{t('from')}</p>
        <Price
          amountMinor={product.fromPriceMinor}
          currency={currency}
          locale={locale}
          className="text-2xl font-bold text-gold-dark"
          trim
        />
        <p className="mt-1 text-sm text-ink-muted">{text(safari.basis, locale)}</p>
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={t('includes')}>
          {safari.tags.map((tag) => (
            <li key={tag.en} className="rounded-lg bg-sand-100 px-2.5 py-1 text-[13px] text-ink">
              {text(tag, locale)}
            </li>
          ))}
        </ul>
        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          {product.freeCancellation ? (
            <p className="text-xs font-medium text-success">{t('free_cancellation')}</p>
          ) : (
            <span />
          )}
          <Button asChild variant="cta" size="sm">
            <Link href={href}>{t('book')}</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
