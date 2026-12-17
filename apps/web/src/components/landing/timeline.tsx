import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { TIMELINE_STEPS } from '@/content/desert';
import { Link } from '@/i18n/routing';
import { SectionHeading } from './heading';
import { productHref } from './types';

/** Six highlights out of the full itinerary (pickup, dune drive, sunset, camp, dinner, drop-off). */
const HIGHLIGHTS = [0, 2, 3, 4, 6, 9].filter((index) => index < TIMELINE_STEPS);

/** "Your evening, hour by hour": a plain vertical timeline, stacked on phones, no scroll effects. */
export function LandingTimeline() {
  const t = useTranslations('landing.timeline');
  const h = useTranslations('home.timeline');
  return (
    <section id="itinerary" aria-labelledby="timeline-title" className="bg-ivory py-14 sm:py-20">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-10">
        <SectionHeading
          id="timeline-title"
          kicker={t('kicker')}
          title={h('title')}
          lead={h('lead')}
        />
        <ol className="mt-10 grid gap-x-8 gap-y-0 md:grid-cols-2">
          {HIGHLIGHTS.map((step) => (
            <li
              key={step}
              className="relative flex gap-4 border-s-2 border-line pb-8 ps-6 last:border-transparent last:pb-0 md:last:border-line md:[&:nth-last-child(2)]:border-transparent"
            >
              <span
                aria-hidden
                className="absolute -start-[7px] top-1.5 h-3 w-3 rounded-full bg-terracotta"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold tabular-nums text-terracotta-deep" dir="ltr">
                  <span className="inline-block">{t(`steps.${step}.time`)}</span>
                </p>
                <p className="mt-1 text-[17px] font-semibold leading-snug text-ink">
                  {t(`steps.${step}.title`)}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <Link
          href={`${productHref('classic-evening-safari')}#itinerary`}
          className="mt-8 inline-flex min-h-11 items-center gap-2 text-base font-bold text-terracotta-deep hover:underline"
        >
          {h('full', { count: TIMELINE_STEPS })}
          <ArrowRight className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
