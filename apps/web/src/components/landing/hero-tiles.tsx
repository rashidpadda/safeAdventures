'use client';

import { ArrowLeft, ArrowRight, Clock3, MapPin, MessageCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { HERO_TILES } from '@/content/desert';
import { Price } from '@/components/price';
import { WhatsAppLink } from '@/components/site-settings';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { photoSrc } from '@/lib/media';
import { productHref, type PriceProps } from './types';

/** Two-digit pager number in Latin digits, always left to right. */
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Six tiles in a CSS scroll-snap track (swipe on phones, arrows and a "01 / 06" pager on desktop).
 * No autoplay, so layout never changes over time. Arrows scroll by physical direction, which stays
 * correct in RTL where `scrollLeft` is negative.
 */
export function HeroTiles({ prices, currency }: PriceProps) {
  const t = useTranslations('home.hero');
  const pk = useTranslations('landing.packages.items');
  const ad = useTranslations('landing.adventures.items');
  const locale = useLocale();
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);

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
    return { ...tile, name, desc, duration, pickup };
  });

  const step = useCallback(() => {
    const first = track.current?.firstElementChild as HTMLElement | null;
    const gap = track.current ? parseFloat(getComputedStyle(track.current).columnGap) || 0 : 0;
    return first ? first.offsetWidth + gap : 0;
  }, []);

  useEffect(() => {
    const node = track.current;
    if (!node) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const size = step();
        if (size)
          setIndex(Math.min(tiles.length - 1, Math.round(Math.abs(node.scrollLeft) / size)));
      });
    };
    node.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      node.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [step, tiles.length]);

  function go(direction: 1 | -1) {
    const node = track.current;
    if (!node) return;
    const rtl = getComputedStyle(node).direction === 'rtl';
    node.scrollBy({ left: direction * step() * (rtl ? -1 : 1), behavior: 'smooth' });
  }

  return (
    <div className="min-w-0">
      <div className="mb-4 hidden items-center justify-end gap-3 lg:flex">
        <p className="text-sm font-bold tabular-nums text-ink" dir="ltr" aria-live="polite">
          {pad(index + 1)} <span className="text-ink-muted">/ {pad(tiles.length)}</span>
        </p>
        {(['prev', 'next'] as const).map((which) => {
          const Icon = which === 'prev' ? ArrowLeft : ArrowRight;
          return (
            <button
              key={which}
              type="button"
              aria-label={t(which)}
              onClick={() => go(which === 'next' ? 1 : -1)}
              className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface text-ink transition-colors hover:bg-stone"
            >
              <Icon className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
            </button>
          );
        })}
      </div>
      <ul
        ref={track}
        aria-label={t('tilesLabel')}
        tabIndex={0}
        className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scroll-padding-inline:1.25rem] sm:-mx-10 sm:px-10 sm:[scroll-padding-inline:2.5rem] lg:mx-0 lg:gap-4 lg:px-0 lg:[scroll-padding-inline:0]"
      >
        {tiles.map((tile, i) => {
          const price = prices[tile.slug];
          return (
            <li
              key={tile.key}
              className="relative h-[470px] min-w-0 shrink-0 basis-[86%] snap-start overflow-hidden rounded-3xl bg-ink shadow-card sm:basis-[60%] lg:h-[520px] lg:basis-[78%]"
            >
              <Image
                src={photoSrc(tile.image)}
                alt=""
                fill
                priority={i === 0}
                sizes="(min-width:1024px) 40vw, (min-width:640px) 60vw, 86vw"
                className="object-cover"
              />
              <div
                aria-hidden
                className="absolute inset-0 bg-[linear-gradient(0deg,rgba(16,42,44,0.94)_0%,rgba(16,42,44,0.45)_48%,rgba(16,42,44,0)_72%)]"
              />
              <p className="absolute start-3.5 top-3.5 inline-flex min-h-[30px] items-center rounded-full bg-white/90 px-3 text-[11.5px] font-bold text-ink">
                {t('badge')}
              </p>
              <div className="absolute inset-x-4 bottom-4 text-white">
                <p className="text-2xl font-extrabold leading-tight tracking-tight">{tile.name}</p>
                <p className="mt-1.5 line-clamp-2 text-sm leading-snug text-white/90">
                  {tile.desc}
                </p>
                <p className="mt-2.5 flex flex-wrap gap-1.5 text-[13px] font-semibold">
                  <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full bg-white/20 px-3 backdrop-blur">
                    <Clock3 className="h-3.5 w-3.5" aria-hidden />
                    {tile.duration}
                  </span>
                  <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full bg-white/20 px-3 backdrop-blur">
                    <MapPin className="h-3.5 w-3.5" aria-hidden />
                    {tile.pickup}
                  </span>
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-3">
                  {price ? (
                    <p className="leading-none">
                      <span className="block text-xs font-semibold uppercase tracking-wide text-white/75 rtl:tracking-normal">
                        {t('from')}
                      </span>
                      <Price
                        amountMinor={price}
                        currency={currency}
                        locale={locale}
                        className="mt-1 block text-2xl font-extrabold"
                      />
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="whatsapp" size="sm">
                      <WhatsAppLink
                        message={t('whatsappMessage', { name: tile.name })}
                        aria-label={`${t('whatsapp')}: ${tile.name}`}
                      >
                        <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
                        {t('whatsapp')}
                      </WhatsAppLink>
                    </Button>
                    <Button asChild size="sm">
                      <Link href={productHref(tile.slug)} aria-label={`${t('book')}: ${tile.name}`}>
                        {t('book')}
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
