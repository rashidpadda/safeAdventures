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
    <section
      id="itinerary"
      aria-labelledby="timeline-title"
      className="bg-stone py-14 sm:py-20 xl:py-[120px]"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-10">
        <SectionHeading
          id="timeline-title"
          kicker={t('kicker')}
          title={h('title')}
          lead={h('lead')}
        />
        <div className="relative mt-9 xl:mt-20">
          {/* Horizontal rail through the dots, desktop only. */}
          <div
            aria-hidden
            className="absolute inset-x-0 top-[9px] hidden h-px bg-teal/70 xl:block"
          />
          <ol className="grid gap-x-8 md:grid-cols-2 xl:grid-cols-6 xl:gap-7">
            {HIGHLIGHTS.map((step) => (
              <li
                key={step}
                className="relative min-w-0 pb-7 ps-11 before:absolute before:inset-y-3 before:start-[9px] before:w-px before:bg-teal/70 last:pb-0 last:before:hidden md:before:hidden xl:pb-0 xl:ps-0"
              >
                <span
                  aria-hidden
                  className="absolute start-0 top-1 block h-[19px] w-[19px] rounded-full bg-teal shadow-[0_0_0_5px_var(--stone)] xl:relative xl:top-0 xl:shadow-[0_0_0_6px_var(--stone)]"
                />
                <p className="text-[22px] font-bold leading-[1.15] tracking-tight text-ink xl:mt-7 xl:text-[26px]">
                  <bdi dir="ltr">{t(`steps.${step}.time`)}</bdi>
                </p>
                <p className="mt-1.5 text-sm leading-[1.6] text-ink/80 xl:mt-3 xl:text-[15px]">
                  {t(`steps.${step}.title`)}
                </p>
              </li>
            ))}
          </ol>
        </div>
        <Link
          href={`${productHref('classic-evening-safari')}#itinerary`}
          className="mt-9 inline-flex min-h-11 items-center gap-3 border-b border-teal pb-1.5 text-sm font-semibold text-teal xl:mt-16 xl:text-[15px]"
        >
          {h('full', { count: TIMELINE_STEPS })}
          <ArrowRight className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
