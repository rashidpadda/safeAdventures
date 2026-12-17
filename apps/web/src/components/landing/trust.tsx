'use client';

import {
  BadgeCheck,
  HeartPulse,
  Headset,
  Info,
  ShieldCheck,
  Umbrella,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { SAFETY_ITEMS } from '@/content/desert';
import { SectionHeading } from './heading';

const SAFETY_ICONS: Record<(typeof SAFETY_ITEMS)[number], LucideIcon> = {
  licensed: BadgeCheck,
  rollCage: ShieldCheck,
  firstAid: HeartPulse,
  insured: Umbrella,
  guides: UserCheck,
  support: Headset,
};

/** "Adventure with confidence": the safety promises on an ink background. */
export function LandingSafety() {
  const t = useTranslations('landing.safety');
  const h = useTranslations('home.safety');
  return (
    <section aria-labelledby="safety-title" className="py-12 sm:py-20 lg:pb-32">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-10">
        <div className="grid grid-cols-1 gap-8 rounded-[28px] bg-ink-deep p-6 text-white sm:rounded-[44px] sm:p-10 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:p-[72px]">
          <div className="min-w-0">
            <SectionHeading dark id="safety-title" kicker={t('kicker')} title={h('title')} />
            <p className="mt-6 hidden items-start gap-3 text-sm leading-[1.8] text-white/75 lg:flex">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber" aria-hidden />
              {t('note')}
            </p>
          </div>
          <ul className="grid min-w-0 grid-cols-2 content-center gap-x-4 sm:gap-x-8">
            {SAFETY_ITEMS.map((key) => {
              const Icon = SAFETY_ICONS[key];
              return (
                <li
                  key={key}
                  className="flex flex-col items-start gap-3 border-b border-white/10 py-4 sm:flex-row sm:items-center sm:gap-4 sm:py-5"
                >
                  <Icon className="h-7 w-7 shrink-0 text-amber" strokeWidth={1.4} aria-hidden />
                  <span className="min-w-0 text-base font-medium leading-snug">
                    {t(`items.${key}`)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="flex items-start gap-3 border-t border-white/10 pt-5 text-sm leading-[1.8] text-white/75 lg:hidden">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber" aria-hidden />
            {t('note')}
          </p>
        </div>
      </div>
    </section>
  );
}
