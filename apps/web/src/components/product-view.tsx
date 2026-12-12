import type { CurrencyCode } from '@safeadventures/shared';
import {
  BadgeCheck,
  CalendarX2,
  Clock,
  Languages,
  Lock,
  Luggage,
  Star,
  Users,
  Zap,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import type { Detail } from '@/lib/catalog';
import { text } from '@/lib/locale';
import { BookingWidget } from './booking-widget';
import { SaveWish } from './save-wish';
import { ExperiencePhoto } from './experience-photo';
import { ProductCard } from './product-card';

export async function ProductView({
  product,
  locale,
  currency,
}: {
  product: Detail;
  locale: string;
  currency: CurrencyCode;
}) {
  const t = await getTranslations('product');
  const book = await getTranslations('booking');
  const card = await getTranslations('card');
  const sections = [['overview', product.description]] as const;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-28">
      <p className="text-sm text-ink-muted">
        <Link href={`/${product.categorySlug}`}>{text(product.categoryName, locale)}</Link> ·{' '}
        {text(product.cityName, locale)}
      </p>
      <div className="mt-3 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <div className="relative aspect-[16/9] overflow-hidden rounded-[2rem] bg-brand-700">
            <ExperiencePhoto
              kind={product.imageKey}
              title={text(product.title, locale)}
              sizes="(min-width: 1024px) 60vw, 100vw"
              priority
            />
          </div>
          <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
            <h1 className="font-display text-5xl text-ink">{text(product.title, locale)}</h1>
            <SaveWish slug={product.slug} />
          </div>
          <p className="mt-3 text-lg text-ink-muted">{text(product.summary, locale)}</p>
          <ul className="mt-5 flex flex-wrap gap-2 text-sm">
            {product.vehicle ? (
              <>
                <Chip icon={Users}>{card('seats', { count: product.vehicle.seats })}</Chip>
                <Chip icon={Luggage}>{card('bags', { count: product.vehicle.luggage })}</Chip>
                <Chip icon={BadgeCheck}>{text(product.vehicle.model, locale)}</Chip>
              </>
            ) : (
              <Chip icon={Clock}>
                {card('hours', { hours: Math.max(1, Math.round(product.durationMinutes / 60)) })}
              </Chip>
            )}
            {product.ratingCount > 0 ? (
              <Chip icon={Star}>
                {product.ratingAvg.toFixed(1)} ({card('reviews', { count: product.ratingCount })})
              </Chip>
            ) : null}
            <Chip icon={Languages}>
              {product.languages.map((code) => code.toUpperCase()).join(' · ')}
            </Chip>
            <Chip icon={Zap}>{t(product.confirmationType)}</Chip>
          </ul>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-muted">
            <li className="inline-flex items-center gap-1.5">
              <BadgeCheck className="h-4 w-4 text-gold-dark" aria-hidden />
              {t('trustLicensed')}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <CalendarX2 className="h-4 w-4 text-gold-dark" aria-hidden />
              {t('trustCancel')}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <Lock className="h-4 w-4 text-gold-dark" aria-hidden />
              {t('trustSecure')}
            </li>
          </ul>
          <div className="mt-8 space-y-8">
            {sections.map(([key, value]) => (
              <section key={key} id={key}>
                <h2 className="font-display text-3xl">{t(key)}</h2>
                <p className="mt-2 text-ink">{text(value, locale)}</p>
              </section>
            ))}
            <section id="highlights">
              <h2 className="font-display text-3xl">{t('highlights')}</h2>
              <ul className="mt-3 list-disc space-y-2 ps-5">
                {product.highlights.map((item) => (
                  <li key={item.en}>{text(item, locale)}</li>
                ))}
              </ul>
            </section>
            <section id="itinerary">
              <h2 className="font-display text-3xl">{t('itinerary')}</h2>
              <ol className="mt-3 space-y-4">
                {product.itinerary.map((step) => (
                  <li key={step.title.en}>
                    <p className="font-semibold">{text(step.title, locale)}</p>
                    <p className="text-ink-muted">{text(step.body, locale)}</p>
                  </li>
                ))}
              </ol>
            </section>
            <section id="included" className="grid gap-6 md:grid-cols-2">
              <div>
                <h2 className="font-display text-3xl">{t('included')}</h2>
                <ul className="mt-3 list-disc space-y-2 ps-5">
                  {product.inclusions.map((item) => (
                    <li key={item.en}>{text(item, locale)}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="font-display text-3xl">{t('excluded')}</h2>
                <ul className="mt-3 list-disc space-y-2 ps-5">
                  {product.exclusions.map((item) => (
                    <li key={item.en}>{text(item, locale)}</li>
                  ))}
                </ul>
              </div>
            </section>
            <section id="bring">
              <h2 className="font-display text-3xl">{t('bring')}</h2>
              <ul className="mt-3 list-disc space-y-2 ps-5">
                {product.whatToBring.map((item) => (
                  <li key={item.en}>{text(item, locale)}</li>
                ))}
              </ul>
            </section>
            <section id="important">
              <h2 className="font-display text-3xl">{t('important')}</h2>
              <ul className="mt-3 list-disc space-y-2 ps-5">
                {product.importantInfo.map((item) => (
                  <li key={item.en}>{text(item, locale)}</li>
                ))}
              </ul>
            </section>
            <section id="safety">
              <h2 className="font-display text-3xl">{t('safety')}</h2>
              <ul className="mt-3 list-disc space-y-2 ps-5">
                {product.safetyStandards.map((item) => (
                  <li key={item.en}>{text(item, locale)}</li>
                ))}
              </ul>
            </section>
            <section id="meeting">
              <h2 className="font-display text-3xl">{t('meeting')}</h2>
              <p className="mt-2">{text(product.meetingPoint.text, locale)}</p>
              <ul className="mt-2 list-disc ps-5">
                {product.pickupZones.map((zone) => (
                  <li key={zone.en}>{text(zone, locale)}</li>
                ))}
              </ul>
              <iframe
                title={t('map')}
                className="mt-4 h-64 w-full rounded-3xl border border-sand-300"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${product.meetingPoint.lng - 0.04}%2C${product.meetingPoint.lat - 0.03}%2C${product.meetingPoint.lng + 0.04}%2C${product.meetingPoint.lat + 0.03}&layer=mapnik&marker=${product.meetingPoint.lat}%2C${product.meetingPoint.lng}`}
              />
              <a
                className="mt-2 inline-block text-gold-dark underline"
                href={`https://www.openstreetmap.org/?mlat=${product.meetingPoint.lat}&mlon=${product.meetingPoint.lng}`}
              >
                {t('openMap')}
              </a>
            </section>
            <section id="cancellation">
              <h2 className="font-display text-3xl">{t('cancellation')}</h2>
              <p className="mt-2">{text(product.cancellation.summary, locale)}</p>
            </section>
            <section id="faqs">
              <h2 className="font-display text-3xl">{t('faqs')}</h2>
              {product.faqs.map((faq) => (
                <details
                  key={faq.q.en}
                  className="mt-3 rounded-2xl border border-sand-300 bg-surface p-4"
                >
                  <summary className="cursor-pointer font-semibold">{text(faq.q, locale)}</summary>
                  <p className="mt-2 text-ink-muted">{text(faq.a, locale)}</p>
                </details>
              ))}
            </section>
          </div>
        </div>
        <div className="lg:sticky lg:top-24 lg:self-start">
          <BookingWidget product={product} currency={currency} />
        </div>
      </div>
      {product.related.length > 0 ? (
        <section className="mt-16">
          <h2 className="font-display text-4xl">{t('related')}</h2>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {product.related.map((item) => (
              <ProductCard key={item.slug} product={item} locale={locale} currency={currency} />
            ))}
          </div>
        </section>
      ) : null}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-sand-300 bg-sand-50 p-3 md:hidden">
        <button
          form="booking-form"
          className="h-12 w-full rounded-full bg-cta font-semibold text-jet"
          type="submit"
        >
          {book('add')}
        </button>
      </div>
    </div>
  );
}

function Chip({ icon: Icon, children }: { icon: typeof Users; children: React.ReactNode }) {
  return (
    <li className="inline-flex items-center gap-1.5 rounded-full border border-sand-300 bg-surface px-3 py-1.5 text-ink">
      <Icon className="h-4 w-4 text-gold-dark" aria-hidden />
      {children}
    </li>
  );
}
