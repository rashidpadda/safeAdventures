import type { CurrencyCode } from '@safeadventures/shared';
import { ArrowRight, CarFront, Clock3, Plane, ShieldCheck, Sunset, Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { ExperiencePhoto } from './experience-photo';
import { Price } from './price';

export interface ServiceChoice {
  slug: 'desert-safaris' | 'car-with-driver' | 'airport-transfers';
  fromMinor: number;
}

export function Hero({
  choices,
  locale,
  currency,
  kicker,
  title,
  body,
}: {
  choices: ServiceChoice[];
  locale: string;
  currency: CurrencyCode;
  /** Hero text: admin wording when set, otherwise the built-in translation. */
  kicker: string;
  title: string;
  body: string;
}) {
  const t = useTranslations('hero');
  const options = {
    'desert-safaris': {
      icon: Sunset,
      photo: 'desert-camp',
      title: t('safariTitle'),
      body: t('safariBody'),
    },
    'car-with-driver': {
      icon: CarFront,
      photo: 'chauffeur',
      title: t('carTitle'),
      body: t('carBody'),
    },
    'airport-transfers': {
      icon: Plane,
      photo: 'airport',
      title: t('airportTitle'),
      body: t('airportBody'),
    },
  } as const;
  return (
    <section className="relative isolate overflow-hidden bg-brand-700 text-white">
      <div className="absolute inset-0 -z-10">
        <ExperiencePhoto
          kind="downtown-burj"
          title=""
          sizes="100vw"
          priority
          className="object-[50%_35%]"
        />
        <div className="absolute inset-0 bg-brand-700/15" />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-700/90 via-brand-700/60 via-40% to-transparent to-75% rtl:bg-gradient-to-l" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-brand-700/90 to-transparent" />
      </div>
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:py-24 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">{kicker}</p>
          <h1 className="mt-4 font-display text-5xl leading-[1.05] md:text-6xl">{title}</h1>
          <p className="mt-5 max-w-xl text-lg text-white/80">{body}</p>
          <ul className="mt-8 grid gap-3 text-sm sm:grid-cols-3">
            {[
              { icon: ShieldCheck, label: t('trustLicensed') },
              { icon: Tag, label: t('trustPrice') },
              { icon: Clock3, label: t('trustSupport') },
            ].map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-accent/40 bg-white/5">
                  <Icon className="h-4 w-4 text-accent" aria-hidden />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[2rem] border border-white/15 bg-white/10 p-4 backdrop-blur-md sm:p-5">
          <p className="px-1 text-sm font-semibold uppercase tracking-[0.18em] text-accent">
            {t('choose')}
          </p>
          <div className="mt-4 grid gap-3">
            {choices.map((choice) => {
              const option = options[choice.slug];
              const Icon = option.icon;
              return (
                <Link
                  key={choice.slug}
                  href={`/${choice.slug}`}
                  className="group grid grid-cols-[5.5rem_1fr] items-center gap-4 rounded-3xl bg-white p-3 text-ink transition hover:ring-2 hover:ring-gold sm:grid-cols-[7rem_1fr]"
                >
                  <span className="relative block aspect-square overflow-hidden rounded-2xl bg-brand-700">
                    <ExperiencePhoto kind={option.photo} title={option.title} sizes="112px" />
                  </span>
                  <span>
                    <span className="flex items-center gap-2 font-display text-xl sm:text-2xl">
                      <Icon className="h-5 w-5 text-gold-dark" aria-hidden />
                      {option.title}
                    </span>
                    <span className="mt-1 block text-sm text-ink-muted">{option.body}</span>
                    <span className="mt-2 flex items-center justify-between gap-2 text-sm">
                      <span>
                        {t('from')}{' '}
                        <Price
                          amountMinor={choice.fromMinor}
                          currency={currency}
                          locale={locale}
                          className="font-semibold"
                        />
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-gold-dark">
                        {t('explore')}
                        <ArrowRight
                          className="h-4 w-4 transition group-hover:translate-x-0.5 rtl:rotate-180"
                          aria-hidden
                        />
                      </span>
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
