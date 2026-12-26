import {
  Activity,
  BadgeCheck,
  ClipboardCheck,
  HeartPulse,
  MapPin,
  ShieldCheck,
  UserCheck,
  Wind,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ComponentType } from 'react';
import { WHY_US_SAFETY_CLAIMS, WHY_US_STATS, type SafetyIcon } from '@/content/pages/why-us';
import { cn } from '@/lib/cn';
import { shownStats } from '@/lib/placeholders';

const ICONS: Record<SafetyIcon, ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
  lead: UserCheck,
  firstAid: HeartPulse,
  checks: ClipboardCheck,
  drivers: BadgeCheck,
  weather: Wind,
  gps: MapPin,
};

function Heading({ id, kicker, title }: { id: string; kicker: string; title: string }) {
  return (
    <>
      <p className="text-xs font-bold uppercase tracking-[0.1em] text-terracotta-deep rtl:tracking-normal">
        {kicker}
      </p>
      <h2 id={id} className="mt-2 text-2xl font-extrabold leading-tight text-ink lg:text-[36px]">
        {title}
      </h2>
    </>
  );
}

/**
 * Sections of the Safety page. The figures are placeholders (Q3/Q25); the rules, timeline and
 * "not for everyone" list come from one constant of unconfirmed claims, and each claim element
 * carries `data-placeholder` (Q32, plan section 9b "Verify before release").
 */
export function WhyUsSafety({
  dtcm,
  supportHours,
}: {
  dtcm: string | null;
  supportHours: string | null;
}) {
  const t = useTranslations('whyUs');
  const locale = useLocale();
  const pick = (value: { en: string; ar: string }) => (locale === 'ar' ? value.ar : value.en);
  const claims = WHY_US_SAFETY_CLAIMS;
  const stats = shownStats(WHY_US_STATS, supportHours);
  return (
    <>
      {stats.length ? (
        <section
          aria-label={t('stats.label')}
          className="mx-auto max-w-[1320px] px-5 pt-10 sm:px-10 lg:pt-16"
        >
          <dl
            className={cn(
              'grid gap-px overflow-hidden rounded-3xl bg-line shadow-card ring-1 ring-line',
              stats.length > 1 && 'grid-cols-2',
              stats.length > 2 && 'lg:grid-cols-4',
            )}
          >
            {stats.map(({ key, value }) => (
              <div key={key} className="flex flex-col-reverse justify-end bg-surface p-5 lg:p-7">
                <dt className="mt-1 text-[13px] leading-snug text-ink-muted lg:text-sm">
                  {t(`stats.${key}`)}
                </dt>
                <dd className="text-[22px] font-extrabold leading-none text-ink lg:text-[32px]">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      <section
        aria-labelledby="why-rules"
        className="mx-auto max-w-[1320px] px-5 py-14 sm:px-10 lg:py-24"
      >
        <Heading id="why-rules" kicker={t('rules.kicker')} title={t('rules.title')} />
        <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {claims.rules.map((rule) => {
            const Icon = ICONS[rule.icon];
            return (
              <li
                key={rule.icon}
                data-placeholder
                className="flex items-start gap-4 rounded-3xl bg-surface p-4 shadow-card ring-1 ring-line lg:block lg:p-6"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-peach text-terracotta-deep lg:h-12 lg:w-12">
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <span className="min-w-0 lg:block">
                  <h3 className="text-base font-extrabold text-ink lg:mt-4 lg:text-lg">
                    {pick(rule.title)}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-muted lg:mt-2 lg:text-[15px]">
                    {pick(rule.text)}
                  </p>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="why-timeline" className="bg-ink py-14 text-surface lg:py-24">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-10">
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-peach rtl:tracking-normal">
            {t('timeline.kicker')}
          </p>
          <h2
            id="why-timeline"
            className="mt-2 text-2xl font-extrabold leading-tight lg:text-[36px]"
          >
            {t('timeline.title')}
          </h2>
          <ol className="mt-8 lg:grid lg:grid-cols-5 lg:gap-6">
            {claims.timeline.map((step, i) => (
              <li
                key={step.title.en}
                data-placeholder
                className="relative ps-8 pb-8 last:pb-0 lg:pb-0 lg:pe-2 lg:ps-0 lg:pt-8"
              >
                <span
                  aria-hidden
                  className="absolute start-0 top-1.5 h-3.5 w-3.5 rounded-full bg-terracotta ring-4 ring-ink lg:top-0"
                />
                {i < claims.timeline.length - 1 ? (
                  <span
                    aria-hidden
                    className="absolute start-[6px] top-5 bottom-0 w-px bg-surface/25 lg:start-4 lg:bottom-auto lg:top-[6px] lg:h-px lg:w-[calc(100%+1.5rem)]"
                  />
                ) : null}
                <p className="text-sm font-extrabold text-peach" dir="ltr">
                  <span className="block text-start">{pick(step.time)}</span>
                </p>
                <h3 className="mt-1.5 text-base font-extrabold">{pick(step.title)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-surface/75">{pick(step.text)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        aria-labelledby="why-not-for-everyone"
        className="mx-auto max-w-[1320px] px-5 py-14 sm:px-10 lg:py-24"
      >
        <div
          data-placeholder
          className="grid gap-6 rounded-3xl bg-peach p-6 lg:grid-cols-2 lg:gap-12 lg:p-10"
        >
          <div>
            <Heading id="why-not-for-everyone" kicker={t('good.kicker')} title={t('good.title')} />
            <p className="mt-3 max-w-[480px] text-[15px] leading-relaxed text-ink-muted">
              {pick(claims.notForEveryone.lead)}
            </p>
          </div>
          <ul className="grid content-center gap-3">
            {claims.notForEveryone.items.map((item) => (
              <li
                key={item.en}
                className="flex min-h-12 items-center gap-3 rounded-2xl bg-surface px-4 py-3 text-[15px] font-semibold text-ink"
              >
                <Activity className="h-5 w-5 shrink-0 text-terracotta-deep" aria-hidden />
                {pick(item)}
              </li>
            ))}
          </ul>
        </div>
        <ul className="mt-6 flex flex-wrap gap-3">
          <li className="inline-flex items-center gap-2.5 rounded-2xl bg-surface px-4 py-3 text-sm shadow-card ring-1 ring-line">
            <ShieldCheck className="h-5 w-5 text-terracotta-deep" aria-hidden />
            <span className="font-bold text-ink">{t('licensed')}</span>
            {dtcm ? (
              <span dir="ltr" className="text-ink-muted">
                {dtcm}
              </span>
            ) : null}
          </li>
        </ul>
      </section>
    </>
  );
}
