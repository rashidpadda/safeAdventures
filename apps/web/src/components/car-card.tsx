import type { CurrencyCode } from '@safeadventures/shared';
import { Briefcase, MapPin, MessageCircle, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import type { Card } from '@/lib/catalog';
import { text } from '@/lib/locale';
import { ExperiencePhoto } from './experience-photo';
import { Price } from './price';
import { Button } from './ui/button';

const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '971500000000';

/** Car-with-driver card: model, class, seats, bags, both packages and the outside-Dubai surcharge. */
export function CarCard({
  product,
  locale,
  currency,
  highlight = false,
}: {
  product: Card;
  locale: string;
  currency: CurrencyCode;
  highlight?: boolean;
}) {
  const t = useTranslations('card');
  const vehicle = product.vehicle;
  if (!vehicle) return null;
  const href = `/${product.categorySlug}/${product.slug}`;
  const model = text(vehicle.model, locale);
  const whatsapp = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    t('whatsappMessage', { model }),
  )}`;
  return (
    <article
      className={`flex h-full flex-col rounded-[2rem] border-2 bg-white p-3 shadow-card transition hover:-translate-y-0.5 hover:border-gold hover:shadow-lg ${
        highlight ? 'border-gold' : 'border-sand-300'
      }`}
    >
      <Link
        href={href}
        className="group relative block aspect-[16/10] overflow-hidden rounded-3xl bg-brand-700"
      >
        <ExperiencePhoto
          kind={product.imageKey}
          title={model}
          className="transition duration-500 group-hover:scale-105"
        />
      </Link>
      <p className="mt-2 text-center text-xs italic text-ink-muted">{t('representative')}</p>
      <div className="flex flex-1 flex-col px-3 pb-3 pt-2">
        <h3 className="font-display text-2xl leading-tight text-ink">
          <Link href={href} className="hover:text-gold-dark">
            {model}
          </Link>
        </h3>
        <ul className="mt-3 flex flex-wrap gap-1.5 text-[13px] text-ink">
          <li className="rounded-xl border border-sand-300 px-2.5 py-1.5">
            {text(vehicle.className, locale)}
          </li>
          <li className="inline-flex items-center gap-1.5 rounded-xl border border-sand-300 px-2.5 py-1.5">
            <Users className="h-3.5 w-3.5 text-gold-dark" aria-hidden />
            {t('seats', { count: vehicle.seats })}
          </li>
          <li className="inline-flex items-center gap-1.5 rounded-xl border border-sand-300 px-2.5 py-1.5">
            <Briefcase className="h-3.5 w-3.5 text-gold-dark" aria-hidden />
            {t('bags', { count: vehicle.luggage })}
          </li>
        </ul>
        <div className="mt-4 flex items-center gap-3 border-y border-dashed border-sand-300 py-4">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gold px-2.5 py-2 text-sm font-semibold text-ink">
            <MapPin className="h-4 w-4" aria-hidden />
            {text(product.cityName, locale)}
          </span>
          <div className="space-y-1 border-s-2 border-gold ps-3">
            <p className="whitespace-nowrap">
              <Price
                amountMinor={vehicle.tenHoursMinor}
                currency={currency}
                locale={locale}
                className="text-base font-semibold text-ink"
              />
              <span className="text-xs text-ink-muted"> / {t('tenHours')}</span>
            </p>
            <p className="whitespace-nowrap">
              <Price
                amountMinor={vehicle.fiveHoursMinor}
                currency={currency}
                locale={locale}
                className="text-base font-semibold text-ink"
              />
              <span className="text-xs text-ink-muted"> / {t('fiveHours')}</span>
            </p>
          </div>
        </div>
        <p className="mt-3 text-center text-sm font-semibold text-gold-dark">
          {t('outsideDubai')}{' '}
          <span className="whitespace-nowrap" dir="ltr">
            +
            <Price amountMinor={vehicle.outsideDubaiMinor} currency={currency} locale={locale} />
          </span>
        </p>
        <div className="mt-auto grid grid-cols-2 gap-3 pt-4">
          <Button asChild variant="cta" className="h-12">
            <Link href={href}>{t('bookOnline')}</Link>
          </Button>
          <Button asChild variant="whatsapp" className="h-12">
            <a href={whatsapp} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-4 w-4" aria-hidden />
              {t('quickWhatsapp')}
            </a>
          </Button>
        </div>
      </div>
    </article>
  );
}
