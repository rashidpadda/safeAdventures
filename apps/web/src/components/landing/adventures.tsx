'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Clock3, Flame } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { Localized } from '@safeadventures/shared';
import {
  ADVENTURE_TABS,
  ADVENTURES,
  type Adventure,
  type AdventureTab,
  type Booking,
} from '@/content/desert';
import { photoSrc } from '@/lib/media';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { Price } from '@/components/price';
import { useSiteSettings, WhatsAppLink } from '@/components/site-settings';
import { SectionHeading } from './heading';
import { Tilt } from './motion';
import { productHref, type PriceProps } from './types';

function Flames({ level, label }: { level: number; label: string }) {
  return (
    <span className="flex items-center gap-0.5" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Flame
          key={n}
          aria-hidden
          className={cn('h-4 w-4', n <= level ? 'fill-sunset text-sunset' : 'text-white/25')}
        />
      ))}
    </span>
  );
}

/** Loads the clip only on first hover, then fades it in over the photo. */
function HoverVideo({ name, active }: { name: string; active: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const video = ref.current;
    if (active && !loaded) setLoaded(true);
    if (!video) return;
    if (active) void video.play().catch(() => undefined);
    else video.pause();
  }, [active, loaded]);
  if (!loaded && !active) return null;
  return (
    <video
      ref={ref}
      className={cn(
        'absolute inset-0 h-full w-full object-cover transition-opacity duration-500',
        active ? 'opacity-100' : 'opacity-0',
      )}
      src={`/videos/${name}.mp4`}
      muted
      loop
      playsInline
      autoPlay
      aria-hidden
      tabIndex={-1}
    />
  );
}

/** One card as shown: built-in adventures with the admin's changes, then extra ones from the admin. */
interface AdventureView {
  key: string;
  group: Adventure['group'];
  family: boolean;
  thrill: number;
  image: string;
  video?: string;
  name: string;
  desc: string;
  duration: string | null;
  booking: Booking;
}

function useAdventures(): AdventureView[] {
  const t = useTranslations('landing.adventures');
  const locale = useLocale();
  const { home } = useSiteSettings();
  const pick = (value: Localized) => (locale === 'ar' ? value.ar : value.en) || value.en;
  const builtIn = ADVENTURES.flatMap((item): AdventureView[] => {
    const change = home.adventures[item.key];
    if (change?.hidden) return [];
    return [
      {
        key: item.key,
        group: item.group,
        family: item.family,
        thrill: change?.thrill ?? item.thrill,
        image: change?.image || item.image,
        // A replaced photo would not match the built-in hover clip.
        video: change?.image ? undefined : item.video,
        name: t(`items.${item.key}.name`),
        desc: t(`items.${item.key}.desc`),
        duration: item.hasDuration ? t(`items.${item.key}.duration`) : null,
        booking: change?.productSlug ? { kind: 'product', slug: change.productSlug } : item.booking,
      },
    ];
  });
  const extra = home.customAdventures.map((item): AdventureView => ({
    key: `extra-${item.id}`,
    group: item.group,
    family: item.family,
    thrill: item.thrill,
    image: item.image,
    name: pick(item.name),
    desc: pick(item.desc),
    duration: pick(item.duration) || null,
    booking: item.productSlug ? { kind: 'product', slug: item.productSlug } : { kind: 'request' },
  }));
  return [...builtIn, ...extra];
}

function AdventureCard({ item, prices, currency }: { item: AdventureView } & PriceProps) {
  const t = useTranslations('landing.adventures');
  const pk = useTranslations('landing.packages.items');
  const locale = useLocale();
  const [hover, setHover] = useState(false);
  const name = item.name;
  const booking = item.booking;
  const price = booking.kind === 'product' ? prices[booking.slug] : undefined;
  return (
    <Tilt className="h-full" max={8}>
      <article
        className="gold-hover group flex bg-[#1a1a1a] shadow-[0_24px_48px_-24px_rgba(0,0,0,0.55)] h-full flex-col overflow-hidden rounded-3xl border border-desert-gold/30 text-white transition hover:border-desert-gold hover:shadow-glow"
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
      >
        <div className="relative aspect-[4/3] overflow-hidden">
          <Image
            src={photoSrc(item.image)}
            alt=""
            fill
            sizes="(min-width:1280px) 25vw, (min-width:640px) 50vw, 100vw"
            className="object-cover transition duration-700 group-hover:scale-110"
          />
          {item.video ? <HoverVideo name={item.video} active={hover} /> : null}
          <div
            aria-hidden
            className="absolute inset-0 bg-gradient-to-t from-dusk/75 via-transparent to-transparent"
          />
          <span className="absolute start-3 top-3 rounded-full bg-dusk/70 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-desert-gold backdrop-blur">
            {t(`tabs.${item.group}`)}
          </span>
          <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 text-sm">
            {item.thrill > 0 ? (
              <Flames level={item.thrill} label={t('thrill', { level: item.thrill })} />
            ) : (
              <span className="text-dune">{t('relaxed')}</span>
            )}
            {item.duration ? (
              <span className="flex items-center gap-1 text-white/90">
                <Clock3 className="h-4 w-4" aria-hidden />
                {item.duration}
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex flex-1 flex-col p-5">
          <h3 className="font-display text-xl uppercase leading-tight">{name}</h3>
          <p className="mt-2 flex-1 text-sm text-white/70">{item.desc}</p>
          <div className="mt-4 flex items-end justify-between gap-3">
            <div className="text-sm">
              {booking.kind === 'product' && price ? (
                <>
                  <span className="block text-xs uppercase tracking-wider text-white/60">
                    {t('from')}
                  </span>
                  <Price
                    amountMinor={price}
                    currency={currency}
                    locale={locale}
                    className="font-poster text-2xl text-desert-gold"
                  />
                </>
              ) : booking.kind === 'included' ? (
                <span className="text-dune">
                  {t('included', { name: pk(`${booking.pkg}.name`) })}
                </span>
              ) : (
                <span className="text-dune">{t('request')}</span>
              )}
            </div>
            {booking.kind === 'request' ? (
              <WhatsAppLink
                message={t('askMessage', { name })}
                className="shrink-0 rounded-full border border-desert-gold/60 px-4 py-2 text-sm font-semibold text-desert-gold transition hover:bg-desert-gold hover:text-dusk"
              >
                {t('ask')}
              </WhatsAppLink>
            ) : (
              <Link
                href={productHref(booking.slug)}
                className="btn-heat shrink-0 rounded-full px-5 py-2 text-sm font-semibold uppercase"
                aria-label={`${t('book')}: ${name}`}
              >
                {t('book')}
              </Link>
            )}
          </div>
        </div>
      </article>
    </Tilt>
  );
}

export function LandingAdventures(props: PriceProps) {
  const t = useTranslations('landing.adventures');
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<AdventureTab>('all');
  const all = useAdventures();
  const items = all.filter((item) =>
    tab === 'all' ? true : tab === 'family' ? item.family : item.group === tab,
  );
  return (
    <section
      id="adventures"
      aria-labelledby="adventures-title"
      className="relative scroll-mt-20 bg-white py-24 text-neutral-900"
    >
      <div className="mx-auto max-w-7xl px-4">
        <SectionHeading
          light
          center
          id="adventures-title"
          kicker={t('kicker')}
          title={t('title')}
          lead={t('subtitle')}
        />
        <div
          role="tablist"
          aria-label={t('filterLabel')}
          className="no-scrollbar mx-auto mt-10 flex max-w-full gap-1 overflow-x-auto rounded-full border border-[#d4af37]/50 bg-neutral-50 p-1 shadow-sm md:w-fit"
        >
          {ADVENTURE_TABS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cn(
                'relative shrink-0 rounded-full px-5 py-2 text-sm font-semibold uppercase tracking-wider transition',
                tab === key ? 'text-dusk' : 'text-neutral-700 hover:text-[#8a6d1a]',
              )}
            >
              {tab === key ? (
                <motion.span
                  layoutId="adventure-tab"
                  className="absolute inset-0 -z-0 rounded-full bg-[linear-gradient(90deg,var(--sunset),var(--desert-gold))]"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                />
              ) : null}
              <span className="relative">{t(`tabs.${key}`)}</span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-center text-sm text-neutral-500" aria-live="polite">
          {t('count', { count: items.length })}
        </p>
        <motion.ul
          layout
          className="mt-8 grid gap-6 [perspective:1400px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          <AnimatePresence mode="popLayout">
            {items.map((item, index) => (
              <motion.li
                key={item.key}
                layout
                initial={reduce ? false : { opacity: 0, y: 40, rotateX: -25 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                exit={reduce ? undefined : { opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.5, delay: reduce ? 0 : Math.min(index, 12) * 0.04 }}
              >
                <AdventureCard item={item} {...props} />
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      </div>
    </section>
  );
}
