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
    <section aria-labelledby="safety-title" className="bg-ink-deep py-14 text-white sm:py-20">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-10">
        <SectionHeading dark id="safety-title" kicker={t('kicker')} title={h('title')} />
        <ul className="mt-10 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 lg:grid-cols-3">
          {SAFETY_ITEMS.map((key) => {
            const Icon = SAFETY_ICONS[key];
            return (
              <li
                key={key}
                className="flex items-center gap-3.5 rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10 text-amber">
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <span className="min-w-0 text-[15px] font-semibold leading-snug">
                  {t(`items.${key}`)}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-8 flex max-w-3xl items-start gap-3 rounded-2xl bg-white/[0.06] p-5 text-sm leading-relaxed text-white/85 ring-1 ring-white/10">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber" aria-hidden />
          {t('note')}
        </p>
      </div>
    </section>
  );
}
