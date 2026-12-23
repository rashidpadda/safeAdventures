'use client';

import {
  Bike,
  CarFront,
  Clock3,
  Crown,
  MapPin,
  MessageCircle,
  Sunrise,
  Sunset,
  Tent,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { useRef, useState, type KeyboardEvent } from 'react';
import { HERO_TILES } from '@/content/desert';
import { Price } from '@/components/price';
import { WhatsAppLink } from '@/components/site-settings';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { photoSrc } from '@/lib/media';
import { cn } from '@/lib/cn';
import { productHref, type PriceProps } from './types';

/** Two-digit pager number in Latin digits, always left to right. */
const pad = (n: number) => String(n).padStart(2, '0');

const ICONS = {
  evening: Sunset,
  morning: Sunrise,
  overnight: Tent,
  quad: Bike,
  duneBashing: CarFront,
  vip: Crown,
} as const;

/**
 * Six icon tabs (scroll-snap row on phones) that drive one full-width dark card with a
 * "01 / 06" pager. No autoplay, so layout never changes over time.
 */
export function HeroTiles({ prices, currency }: PriceProps) {
  const t = useTranslations('home.hero');
  const pk = useTranslations('landing.packages.items');
  const ad = useTranslations('landing.adventures.items');
  const locale = useLocale();
  const [index, setIndex] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const rtl = locale === 'ar';

  /** ARIA tabs pattern: arrows (mirrored in RTL), Home and End move focus and selection together. */
  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, from: number, count: number) => {
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';
    let next: number;
    if (event.key === forward) next = (from + 1) % count;
    else if (event.key === back) next = (from - 1 + count) % count;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = count - 1;
    else return;
    event.preventDefault();
    setIndex(next);
    tabRefs.current[next]?.focus();
  };

  const tiles = HERO_TILES.map((tile) => {
    const source = tile.from === 'packages' ? pk : ad;
    const name = source(`${tile.key}.name`);
    const desc =
      tile.from === 'packages'
        ? Object.values(pk.raw(`${tile.key}.includes`) as Record<string, string>)
            .slice(0, 3)
            .join(', ')
        : ad(`${tile.key}.desc`);
    const duration =
      tile.from === 'packages' ? pk(`${tile.key}.duration`) : ad(`${tile.key}.duration`);
    const pickup = tile.from === 'packages' ? pk(`${tile.key}.pickup`) : t('pickup');
    const href = `${productHref(tile.slug)}${tile.anchor ? `#${tile.anchor}` : ''}`;
    return { ...tile, name, desc, duration, pickup, href };
  });
  const tile = tiles[index]!;
  const price = prices[tile.slug];

  return (
    <div className="min-w-0">
      <div
        role="tablist"
        aria-label={t('tilesLabel')}
        className="no-scrollbar -mx-5 mt-6 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-5 pb-3 pt-1 [scroll-padding-inline:1.25rem] sm:mt-8 sm:gap-3.5 sm:[justify-content:safe_center] lg:mx-0 lg:overflow-visible lg:px-0 lg:pb-0"
      >
        {tiles.map((item, i) => {
          const Icon = ICONS[item.key as keyof typeof ICONS];
          const on = i === index;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              id={`hero-tab-${item.key}`}
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              onKeyDown={(event) => onTabKeyDown(event, i, tiles.length)}
              aria-controls="hero-card"
              data-placeholder={item.anchor ? 'hero-tile' : undefined}
              onClick={() => setIndex(i)}
              className={cn(
                'flex min-h-[44px] w-[98px] shrink-0 snap-start flex-col items-center gap-2.5 rounded-[18px] px-2 pb-3.5 pt-4 text-center text-[13px] font-bold leading-tight transition-shadow sm:w-[132px] sm:text-sm',
                on
                  ? 'bg-peach text-terracotta-deep shadow-[0_0_0_2px_var(--terracotta)]'
                  : 'bg-surface text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-stone',
              )}
            >
              <span
                className={cn(
                  'grid h-11 w-11 place-items-center rounded-2xl sm:h-[52px] sm:w-[52px]',
                  on ? 'bg-terracotta text-white' : 'bg-stone text-ink',
                )}
              >
                <Icon className="h-6 w-6 sm:h-[26px] sm:w-[26px]" strokeWidth={1.7} aria-hidden />
              </span>
              {t(`tab.${item.key}`)}
            </button>
          );
        })}
      </div>

      <div
        id="hero-card"
        role="tabpanel"
        aria-labelledby={`hero-tab-${tile.key}`}
        className="mt-3 overflow-hidden rounded-3xl bg-surface shadow-card sm:mt-9 sm:rounded-[32px] sm:bg-ink"
      >
        <div className="relative h-[330px] bg-ink sm:h-[480px]">
          {tiles.map((item, i) => (
            <Image
              key={item.key}
              src={photoSrc(item.image)}
              alt=""
              fill
              priority={i === 0}
              sizes="(min-width:1320px) 1280px, 100vw"
              className={cn(
                'object-cover transition-opacity duration-500',
                i === index ? 'opacity-100' : 'opacity-0',
              )}
            />
          ))}
          <div
            aria-hidden
            className="absolute inset-0 bg-[linear-gradient(0deg,rgba(16,42,44,0.92)_0%,rgba(16,42,44,0.4)_45%,rgba(16,42,44,0)_70%)] sm:bg-[linear-gradient(0deg,rgba(16,42,44,0.9)_0%,rgba(16,42,44,0.45)_38%,rgba(16,42,44,0)_62%)]"
          />
          <p className="absolute start-3.5 top-3.5 inline-flex h-[30px] items-center rounded-full bg-white/90 px-3 text-[11.5px] font-bold text-ink sm:start-7 sm:top-6 sm:h-9 sm:px-4 sm:text-[13px]">
            {t('badge')}
          </p>
          <div className="absolute inset-x-4 bottom-4 flex flex-col gap-5 text-white sm:inset-x-10 sm:bottom-9 sm:flex-row sm:items-end sm:gap-8">
            <div className="min-w-0 flex-1">
              <p
                className="hidden text-[13px] font-bold tabular-nums tracking-[0.08em] text-peach sm:block"
                dir="ltr"
                aria-live="polite"
              >
                {pad(index + 1)} / {pad(tiles.length)}
              </p>
              <h2 className="text-2xl font-extrabold leading-[1.15] tracking-tight sm:mt-2.5 sm:text-4xl xl:text-[38px]">
                {tile.name}
              </h2>
              <p className="mt-1.5 line-clamp-2 text-sm leading-snug text-white/90 sm:mt-2 sm:text-[17px] sm:leading-normal">
                {tile.desc}
              </p>
              <p className="mt-2.5 flex flex-wrap gap-1.5 text-[13px] font-semibold sm:mt-3.5 sm:gap-2">
                <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full bg-white/20 px-3 backdrop-blur">
                  <Clock3 className="h-3.5 w-3.5" aria-hidden />
                  {tile.duration}
                </span>
                <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full bg-white/20 px-3 backdrop-blur">
                  <MapPin className="h-3.5 w-3.5" aria-hidden />
                  {tile.pickup}
                </span>
              </p>
            </div>
            <div className="hidden shrink-0 text-end sm:block">
              <HeroBuy
                price={price}
                currency={currency}
                locale={locale}
                tile={tile}
                from={t('from')}
                whatsapp={t('whatsapp')}
                book={t('book')}
                message={t('whatsappMessage', { name: tile.name })}
              />
            </div>
          </div>
        </div>
        <div className="p-4 sm:hidden">
          <HeroBuy
            price={price}
            currency={currency}
            locale={locale}
            tile={tile}
            from={t('from')}
            whatsapp={t('whatsapp')}
            book={t('book')}
            message={t('whatsappMessage', { name: tile.name })}
            light
          />
        </div>
      </div>
    </div>
  );
}

function HeroBuy({
  price,
  currency,
  locale,
  tile,
  from,
  whatsapp,
  book,
  message,
  light,
}: {
  price: number | undefined;
  currency: PriceProps['currency'];
  locale: string;
  tile: { name: string; href: string };
  from: string;
  whatsapp: string;
  book: string;
  message: string;
  light?: boolean;
}) {
  return (
    <div className={cn(light && 'flex flex-wrap items-center justify-between gap-3')}>
      {price ? (
        <p className="leading-none">
          <span
            className={cn(
              'block text-[13px] font-semibold',
              light ? 'text-ink-muted' : 'text-white/80',
            )}
          >
            {from}
          </span>
          <Price
            amountMinor={price}
            currency={currency}
            locale={locale}
            className={cn(
              'mt-1.5 block font-extrabold',
              light ? 'text-2xl text-ink' : 'text-[30px]',
            )}
            trim
          />
        </p>
      ) : null}
      <div className={cn('flex flex-wrap gap-2.5', !light && 'mt-4')}>
        <Button asChild variant="whatsapp" size="md">
          <WhatsAppLink message={message} aria-label={`${whatsapp}: ${tile.name}`}>
            <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
            {whatsapp}
          </WhatsAppLink>
        </Button>
        <Button asChild size="md">
          <Link href={tile.href} aria-label={`${book}: ${tile.name}`}>
            {book}
          </Link>
        </Button>
      </div>
    </div>
  );
}
