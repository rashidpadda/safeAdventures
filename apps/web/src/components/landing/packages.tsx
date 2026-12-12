'use client';

import {
  Bike,
  Bird,
  Camera,
  Car,
  Check,
  Clock3,
  Coffee,
  Crown,
  Flame,
  Gauge,
  Hand,
  Moon,
  Music,
  Snowflake,
  Star,
  Sunrise,
  Sunset,
  Tent,
  UtensilsCrossed,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { PACKAGES } from '@/content/desert';
import { useSiteSettings } from '@/components/site-settings';
import { photoSrc } from '@/lib/media';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { Price } from '@/components/price';
import { SectionHeading } from './heading';
import { Reveal, RevealItem, Tilt } from './motion';
import { productHref, type PriceProps } from './types';

const ICONS: Record<string, LucideIcon> = {
  clock: Clock3,
  car: Car,
  board: Snowflake,
  camel: Sunset,
  bike: Bike,
  sunset: Sunset,
  utensils: UtensilsCrossed,
  music: Music,
  flame: Flame,
  hand: Hand,
  wind: Wind,
  moon: Moon,
  tent: Tent,
  star: Star,
  sunrise: Sunrise,
  coffee: Coffee,
  crown: Crown,
  camera: Camera,
  balloon: Wind,
  bird: Bird,
  gauge: Gauge,
};

export function LandingPackages({ prices, currency }: PriceProps) {
  const t = useTranslations('landing.packages');
  const locale = useLocale();
  const { home } = useSiteSettings();
  // Built-in packages with the admin's changes; hidden ones drop out.
  const packages = PACKAGES.flatMap((pkg) => {
    const change = home.packages[pkg.key];
    if (change?.hidden) return [];
    return [
      {
        ...pkg,
        image: change?.image || pkg.image,
        slug: change?.productSlug || pkg.slug,
        popular: change?.popular ?? pkg.popular ?? false,
      },
    ];
  });
  const bring = Object.values(t.raw('bringItems') as Record<string, string>);
  return (
    <section
      id="packages"
      aria-labelledby="packages-title"
      className="relative scroll-mt-20 overflow-hidden bg-white py-24"
    >
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.18),transparent_70%)]"
      />
      <div className="relative mx-auto max-w-7xl px-4">
        <SectionHeading
          center
          id="packages-title"
          kicker={t('kicker')}
          title={t('title')}
          lead={t('subtitle')}
        />
        <Reveal
          className="mt-14 grid items-stretch gap-6 [perspective:1600px] md:grid-cols-2 lg:grid-cols-3"
          stagger={0.1}
        >
          {packages.map((pkg) => {
            const includes = Object.values(
              t.raw(`items.${pkg.key}.includes`) as Record<string, string>,
            );
            const price = prices[pkg.slug];
            const name = t(`items.${pkg.key}.name`);
            return (
              <RevealItem
                key={pkg.key}
                as="article"
                className={cn(pkg.popular && 'lg:-mt-4 lg:mb-4')}
                variants={{
                  hidden: { opacity: 0, rotateY: -35, y: 60 },
                  shown: {
                    opacity: 1,
                    rotateY: 0,
                    y: 0,
                    transition: { duration: 0.8, ease: [0.2, 0.8, 0.2, 1] },
                  },
                }}
              >
                <Tilt className="h-full" max={6}>
                  <div
                    className={cn(
                      'gold-hover relative flex h-full flex-col overflow-hidden rounded-3xl border bg-surface shadow-xl transition hover:-translate-y-1',
                      pkg.popular
                        ? 'border-sunset shadow-[0_30px_60px_-20px_rgba(212,175,55,0.55)] ring-2 ring-sunset'
                        : 'border-desert-gold/40',
                    )}
                  >
                    <div className="relative aspect-[16/10]">
                      <Image
                        src={photoSrc(pkg.image)}
                        alt=""
                        fill
                        sizes="(min-width:1024px) 33vw, (min-width:768px) 50vw, 100vw"
                        className="object-cover"
                      />
                      <div
                        aria-hidden
                        className="absolute inset-0 bg-gradient-to-t from-dusk/85 via-dusk/10 to-transparent"
                      />
                      {pkg.popular ? (
                        <span className="absolute end-4 top-4 rounded-full bg-sunset px-3 py-1 font-poster text-lg tracking-wider text-jet shadow-glow">
                          ★ {t('popular')}
                        </span>
                      ) : null}
                      <div className="absolute inset-x-5 bottom-4 text-white">
                        <h3 className="font-display text-3xl uppercase leading-none">{name}</h3>
                        <p className="mt-1 text-sm text-dune">
                          {t(`items.${pkg.key}.pickup`)} · {t(`items.${pkg.key}.duration`)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <ul className="grid gap-2 text-sm text-ink">
                        {includes.map((line, index) => {
                          const Icon = ICONS[pkg.icons[index] ?? ''] ?? Check;
                          return (
                            <li key={index} className="flex items-start gap-2">
                              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-sunset" aria-hidden />
                              {line}
                            </li>
                          );
                        })}
                      </ul>
                      <details className="group mt-4 rounded-2xl bg-sand-100 px-4 py-3 text-sm">
                        <summary className="cursor-pointer list-none font-semibold text-gold-dark marker:hidden">
                          {t('bring')}
                          <span
                            aria-hidden
                            className="ms-2 inline-block transition group-open:rotate-180"
                          >
                            ⌄
                          </span>
                        </summary>
                        <ul className="mt-2 list-disc space-y-1 ps-5 text-ink-muted">
                          {bring.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                      </details>
                      <div className="mt-6 flex items-end justify-between gap-3 border-t border-sand-300 pt-5">
                        <div>
                          <span className="block text-xs uppercase tracking-wider text-ink-muted">
                            {t('from')}
                          </span>
                          {price ? (
                            <Price
                              amountMinor={price}
                              currency={currency}
                              locale={locale}
                              className="font-poster text-3xl text-ink"
                            />
                          ) : (
                            <span className="font-poster text-3xl text-ink">—</span>
                          )}
                        </div>
                        <Link
                          href={productHref(pkg.slug)}
                          className="btn-heat rounded-full px-6 py-3 font-display uppercase tracking-wider"
                          aria-label={`${t('book')}: ${name}`}
                        >
                          {t('book')}
                        </Link>
                      </div>
                    </div>
                  </div>
                </Tilt>
              </RevealItem>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}
