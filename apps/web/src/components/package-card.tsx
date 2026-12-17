import { ArrowRight, Check, Clock3 } from 'lucide-react';
import Image from 'next/image';
import type { CurrencyCode } from '@safeadventures/shared';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { photoSrc } from '@/lib/media';
import { Price } from './price';
import { WishHeart } from './wish-heart';

/** How many included items the card lists before "+N more included". */
const SHOWN = 4;

/**
 * Safari package card (home now; listing, wishlist and related products reuse it later).
 * Below `md` it is a compact horizontal row (thumbnail, text, heart and arrow); from `md` it is the
 * vertical card. Presentational: all text arrives as props so it works in server and client components.
 * `priceMinor` is the live catalog price in AED minor units; without it the price block is hidden.
 */
export function PackageCard({
  href,
  name,
  image,
  badge,
  meta,
  includes,
  moreIncluded,
  priceMinor,
  currency,
  locale,
  fromLabel,
  vatLabel,
  ctaLabel,
  wish,
  priority = false,
  className,
}: {
  href: string;
  name: string;
  image: string;
  badge?: string;
  /** Short facts such as pickup time and duration. */
  meta: string[];
  includes: string[];
  /** "+{n} more included" text, already translated, shown when the list is longer than the card shows. */
  moreIncluded?: (count: number) => string;
  priceMinor?: number;
  currency: CurrencyCode;
  locale: string;
  fromLabel: string;
  vatLabel: string;
  ctaLabel: string;
  /** Wishlist heart: beside the arrow on the mobile row, over the photo from `md`. */
  wish?: { slug: string; save: string; saved: string };
  priority?: boolean;
  className?: string;
}) {
  const shown = includes.slice(0, SHOWN);
  const more = includes.length - shown.length;
  return (
    <article
      className={cn(
        'relative flex h-full items-center gap-3.5 overflow-hidden rounded-[26px] bg-surface p-2.5 pe-3 shadow-card transition-shadow md:flex-col md:items-stretch md:gap-0 md:rounded-2xl md:p-0 md:hover:shadow-[0_0_0_1px_var(--line),0_24px_44px_-22px_rgba(16,42,44,0.35)]',
        className,
      )}
    >
      <div className="relative h-[108px] w-[92px] shrink-0 overflow-hidden rounded-[18px] md:aspect-[16/10] md:h-auto md:w-full md:rounded-none">
        <Image
          src={photoSrc(image)}
          alt=""
          fill
          priority={priority}
          sizes="(min-width:1280px) 30vw, (min-width:768px) 48vw, 92px"
          className="object-cover"
        />
        {badge ? (
          <span className="absolute start-3 top-3 hidden rounded-lg bg-terracotta-deep px-3 py-1.5 text-xs font-bold leading-none text-white md:block">
            {badge}
          </span>
        ) : null}
        {wish ? (
          <WishHeart
            slug={wish.slug}
            saveLabel={wish.save}
            savedLabel={wish.saved}
            className="absolute end-3 top-3 hidden bg-white/90 shadow-card md:grid"
          />
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col md:px-5 md:pb-5 md:pt-5">
        {badge ? (
          <span className="mb-1.5 w-fit rounded-md bg-terracotta-deep px-2 py-1 text-[10px] font-bold leading-none text-white md:hidden">
            {badge}
          </span>
        ) : null}
        <p className="flex items-center gap-x-2.5 gap-y-1 text-xs font-medium text-ink-muted max-md:truncate md:flex-wrap md:text-[13px] md:font-semibold md:text-teal">
          <Clock3 className="hidden h-3.5 w-3.5 shrink-0 md:block" aria-hidden />
          {meta.map((item, index) => (
            <span key={item} className="inline-flex items-center gap-2.5">
              {index > 0 ? (
                <span aria-hidden className="h-1 w-1 rounded-full bg-ink-muted/50" />
              ) : null}
              {item}
            </span>
          ))}
        </p>
        <h3 className="mt-1.5 text-[22px] font-bold leading-[1.15] tracking-tight text-ink md:mt-3 md:text-xl md:leading-snug">
          {name}
        </h3>
        <ul className="mb-5 mt-4 hidden gap-2.5 border-t border-line pt-4 text-sm text-ink/80 md:grid">
          {shown.map((line) => (
            <li key={line} className="flex items-center gap-2.5">
              <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
              {line}
            </li>
          ))}
          {more > 0 && moreIncluded ? (
            <li className="ps-[26px] font-semibold text-teal">{moreIncluded(more)}</li>
          ) : null}
        </ul>
        <div className="mt-1.5 flex flex-wrap items-end justify-between gap-3 md:mt-auto">
          {priceMinor ? (
            <p className="leading-none">
              <span className="block text-[11.5px] font-semibold text-ink-muted md:text-xs">
                {fromLabel}
              </span>
              <Price
                amountMinor={priceMinor}
                currency={currency}
                locale={locale}
                className="mt-1.5 block whitespace-nowrap text-xl leading-none font-extrabold text-ink md:text-2xl"
              />
              <span className="mt-1 hidden text-xs text-ink-muted md:block">{vatLabel}</span>
            </p>
          ) : (
            <span />
          )}
          <Link
            href={href}
            aria-label={`${ctaLabel}: ${name}`}
            className="hidden h-11 items-center justify-center whitespace-nowrap rounded-[14px] bg-terracotta px-[18px] text-base font-bold text-white transition-colors hover:bg-terracotta-deep md:inline-flex"
          >
            {ctaLabel}
          </Link>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-center gap-1 self-stretch justify-between md:hidden">
        {wish ? (
          <WishHeart slug={wish.slug} saveLabel={wish.save} savedLabel={wish.saved} />
        ) : (
          <span />
        )}
        <Link
          href={href}
          aria-label={`${ctaLabel}: ${name}`}
          className="grid h-11 w-11 place-items-center rounded-full bg-ink text-white after:absolute after:inset-0 after:content-['']"
        >
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
        </Link>
      </div>
    </article>
  );
}
