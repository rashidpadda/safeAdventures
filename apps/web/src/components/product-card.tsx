import { CURRENCIES, type CurrencyCode } from '@safeadventures/shared';
import { Clock, Luggage, MapPin, Star, Users, Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import type { Card } from '@/lib/catalog';
import { text } from '@/lib/locale';
import { ExperiencePhoto } from './experience-photo';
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
  const href = `/${product.categorySlug}/${product.slug}`;
  const hours = Math.max(1, Math.round(product.durationMinutes / 60));
  const vehicle = product.vehicle;
  const chauffeur = product.type === 'chauffeur';
  return (
    <article className="gold-hover group flex h-full flex-col overflow-hidden rounded-3xl border border-sand-300 bg-surface shadow-card transition hover:-translate-y-0.5 hover:border-gold hover:shadow-glow">
      <Link href={href} className="relative block aspect-[16/10] overflow-hidden bg-brand-700">
        <ExperiencePhoto
          kind={product.imageKey}
          title={text(product.title, locale)}
          className="transition duration-500 group-hover:scale-105"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-jet/45 via-transparent to-jet/15"
        />
        <div className="absolute inset-x-0 top-0 flex flex-wrap gap-2 p-3">
          {product.badges
            .filter((badge) => badge !== 'free_cancellation')
            .map((badge) => (
              <span
                key={badge}
                className="rounded-full bg-brand-700/85 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-accent backdrop-blur"
              >
                {t(badge as 'bestseller')}
              </span>
            ))}
        </div>
        {vehicle ? (
          <span className="absolute bottom-3 start-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-ink">
            {text(vehicle.className, locale)}
          </span>
        ) : null}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="font-display text-2xl leading-tight text-ink">
          <Link href={href}>{text(product.title, locale)}</Link>
        </h3>
        {vehicle ? <p className="text-sm text-ink-muted">{text(vehicle.model, locale)}</p> : null}
        <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-ink-muted">
          {vehicle ? (
            <>
              <li className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-gold-dark" aria-hidden />
                {t('seats', { count: vehicle.seats })}
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Luggage className="h-4 w-4 text-gold-dark" aria-hidden />
                {t('bags', { count: vehicle.luggage })}
              </li>
            </>
          ) : (
            <li className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-gold-dark" aria-hidden />
              {t('hours', { hours })}
            </li>
          )}
          <li className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-gold-dark" aria-hidden />
            {text(product.cityName, locale)}
          </li>
          {product.ratingCount > 0 ? (
            <li className="inline-flex items-center gap-1.5">
              <Star className="h-4 w-4 fill-gold text-gold" aria-hidden />
              {product.ratingAvg.toFixed(1)}
              <span className="sr-only">, </span>
              <span>({t('reviews', { count: product.ratingCount })})</span>
            </li>
          ) : null}
          {product.confirmationType === 'instant' ? (
            <li className="inline-flex items-center gap-1.5">
              <Zap className="h-4 w-4 text-gold-dark" aria-hidden />
              {t('instant')}
            </li>
          ) : null}
        </ul>
        {product.freeCancellation ? (
          <p className="text-sm font-medium text-success">{t('free_cancellation')}</p>
        ) : null}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-sand-300 pt-4">
          <p className="text-ink">
            <span className="block text-xs uppercase tracking-wide text-ink-muted">
              {chauffeur ? t('fromPackage') : t('from')}
            </span>
            <Price
              amountMinor={product.fromPriceMinor}
              currency={currency}
              locale={locale}
              className="text-xl font-semibold"
              trim
            />
          </p>
          <Button asChild variant="cta" size="sm">
            <Link href={href}>{t('book')}</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

export const currencyCodes = CURRENCIES;
