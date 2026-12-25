'use client';

import { ExternalLink, Star, User } from 'lucide-react';
import { REVIEW_PLATFORMS } from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useSiteSettings } from '@/components/site-settings';
import { HOME_PLACEHOLDERS, SAMPLE_REVIEWS } from '@/content/home-placeholders';
import { hasToken } from '@/lib/placeholders';
import { SectionHeading } from './heading';

/**
 * Review summary, review cards and the review-site links. The rating, count and each quote in
 * `home-placeholders.ts` show only once they hold real values; with nothing to show, no section.
 */
export function LandingReviews() {
  const t = useTranslations('home.reviews');
  const platforms = useTranslations('landing.testimonials');
  const locale = useLocale();
  const settings = useSiteSettings();
  const { rating, reviewCount } = HOME_PLACEHOLDERS;
  const summary = !hasToken(rating) && !hasToken(reviewCount);
  const reviews = SAMPLE_REVIEWS.filter(
    (r) => !hasToken([r.name, r.trip, r.quote.en, r.quote.ar].join(' ')),
  );
  const links = REVIEW_PLATFORMS.flatMap((platform) => {
    const href = settings.reviewLinks[platform]?.trim();
    return href ? [{ platform, href }] : [];
  });
  if (!summary && !reviews.length && !links.length) return null;
  return (
    <section aria-labelledby="reviews-title" className="bg-surface py-14 sm:py-20">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-10">
        <SectionHeading id="reviews-title" kicker={t('kicker')} title={t('title')} />
        {summary ? (
          <div className="mt-8 flex items-center gap-4 rounded-[20px] bg-surface p-4 shadow-card sm:inline-flex">
            <span
              className="text-[34px] font-extrabold leading-none tracking-tight text-ink"
              dir="ltr"
            >
              {rating}
            </span>
            <p className="text-[13px] leading-normal text-ink-muted">
              <span className="flex gap-0.5 text-amber" aria-hidden>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className="h-4 w-4 fill-current" />
                ))}
              </span>
              {t('summary', { count: reviewCount })}
            </p>
          </div>
        ) : null}
        {reviews.length ? (
          <ul
            aria-label={t('title')}
            tabIndex={0}
            className="no-scrollbar -mx-5 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-3 [scroll-padding-inline:1.25rem] sm:-mx-10 sm:px-10 sm:[scroll-padding-inline:2.5rem] xl:mx-0 xl:grid xl:grid-cols-3 xl:overflow-visible xl:px-0"
          >
            {reviews.map((review) => (
              <li
                key={review.id}
                className="flex min-w-0 shrink-0 basis-[86%] snap-start flex-col gap-3.5 rounded-[22px] bg-surface p-[22px] shadow-card sm:basis-[46%] xl:basis-auto"
              >
                <p className="flex justify-end">
                  <span className="rounded-full bg-stone px-2.5 py-1.5 text-[11px] font-semibold leading-none text-ink/80">
                    {review.source}
                  </span>
                </p>
                <blockquote className="flex-1 text-[17px] font-medium leading-[1.6] text-ink">
                  {locale === 'ar' ? review.quote.ar : review.quote.en}
                </blockquote>
                <p className="flex items-center gap-2.5 text-[12.5px] leading-snug text-ink-muted">
                  <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full bg-teal text-white">
                    <User className="h-5 w-5" aria-hidden />
                  </span>
                  <span>
                    <b className="block text-sm font-bold text-ink" dir="ltr">
                      {review.name}
                    </b>
                    <span dir="ltr">{review.trip}</span>
                  </span>
                </p>
              </li>
            ))}
          </ul>
        ) : null}
        <ul className="mt-4 flex flex-wrap gap-x-6">
          {links.map(({ platform, href }) => {
            const name = platforms(`platforms.${platform}`);
            return (
              <li key={platform}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-terracotta-deep hover:underline"
                >
                  {platforms('reviewOn', { platform: name })}
                  <ExternalLink className="h-4 w-4" aria-hidden />
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
