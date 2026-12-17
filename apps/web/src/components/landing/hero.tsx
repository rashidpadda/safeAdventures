'use client';

import { useTranslations } from 'next-intl';
import { HeroTiles } from './hero-tiles';
import type { PriceProps } from './types';

/** Home hero: headline on the start side, six swipeable tiles on the other (stacked on phones). */
export function LandingHero({
  title,
  subtitle,
  prices,
  currency,
}: { title: string; subtitle: string } & PriceProps) {
  const t = useTranslations('home.hero');
  // The last word gets the board's soft underline highlight.
  const words = title.trim().split(' ');
  const last = words.pop() ?? '';
  return (
    <section
      aria-label={t('label')}
      className="overflow-hidden bg-ivory pb-8 pt-8 sm:pt-10 lg:pb-14 lg:pt-14"
    >
      <div className="mx-auto grid max-w-[1320px] items-center gap-7 px-5 sm:px-10 lg:grid-cols-[5fr_7fr] lg:gap-12">
        <div className="min-w-0">
          <h1 className="text-[34px] font-extrabold leading-[1.12] tracking-[-0.03em] text-ink [text-wrap:balance] sm:text-5xl xl:text-7xl xl:leading-[1.05]">
            {words.length ? `${words.join(' ')} ` : ''}
            <span className="shadow-[inset_0_-0.22em_0_var(--peach)]">{last}</span>
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-muted sm:mt-5 sm:text-lg lg:text-xl">
            {subtitle}
          </p>
        </div>
        <HeroTiles prices={prices} currency={currency} />
      </div>
    </section>
  );
}
