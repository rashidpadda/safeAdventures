'use client';

import { useTranslations } from 'next-intl';
import { HeroTiles } from './hero-tiles';
import type { PriceProps } from './types';

/** Home hero: centred headline, six icon tabs and one dark card for the chosen safari. */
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
      <div className="mx-auto max-w-[1320px] px-5 sm:px-10">
        <div className="mx-auto min-w-0 max-w-3xl sm:text-center">
          <h1 className="text-[34px] font-extrabold leading-[1.12] tracking-[-0.03em] text-ink [text-wrap:balance] sm:text-5xl xl:text-7xl xl:leading-[1.05]">
            {words.length ? `${words.join(' ')} ` : ''}
            <span className="shadow-[inset_0_-0.22em_0_var(--peach)]">{last}</span>
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-muted sm:mx-auto sm:mt-[18px] sm:max-w-[620px] sm:text-[19px]">
            {subtitle}
          </p>
        </div>
        <HeroTiles prices={prices} currency={currency} />
      </div>
    </section>
  );
}
