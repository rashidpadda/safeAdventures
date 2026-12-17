import { Check, Clock3 } from 'lucide-react';
import Image from 'next/image';
import type { CurrencyCode } from '@safeadventures/shared';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { photoSrc } from '@/lib/media';
import { Price } from './price';

/** How many included items the card lists before "+N more included". */
const SHOWN = 4;

/**
 * Safari package card (home now; listing, wishlist and related products reuse it later).
 * Presentational: all text arrives as props so it works in server and client components.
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
  priority?: boolean;
  className?: string;
}) {
  const shown = includes.slice(0, SHOWN);
  const more = includes.length - shown.length;
  return (
    <article
      className={cn(
        'flex h-full flex-col overflow-hidden rounded-2xl bg-surface shadow-card transition-shadow hover:shadow-[0_0_0_1px_var(--line),0_24px_44px_-22px_rgba(16,42,44,0.35)]',
        className,
      )}
    >
      <div className="relative aspect-[16/10]">
        <Image
          src={photoSrc(image)}
          alt=""
          fill
          priority={priority}
          sizes="(min-width:1280px) 30vw, (min-width:768px) 48vw, 100vw"
          className="object-cover"
        />
        {badge ? (
          <span className="absolute start-3 top-3 rounded-lg bg-terracotta-deep px-3 py-1.5 text-xs font-bold leading-none text-white">
            {badge}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col px-5 pb-5 pt-5">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] font-semibold text-teal">
          <Clock3 className="h-3.5 w-3.5" aria-hidden />
          {meta.map((item, index) => (
            <span key={item} className="inline-flex items-center gap-2.5">
              {index > 0 ? (
                <span aria-hidden className="h-1 w-1 rounded-full bg-ink-muted/50" />
              ) : null}
              {item}
            </span>
          ))}
        </p>
        <h3 className="mt-3 text-xl font-bold leading-snug tracking-tight text-ink">{name}</h3>
        <ul className="mb-5 mt-4 grid gap-2.5 border-t border-line pt-4 text-sm text-ink/80">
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
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3">
          {priceMinor ? (
            <p className="leading-none">
              <span className="block text-xs font-semibold text-ink-muted">{fromLabel}</span>
              <Price
                amountMinor={priceMinor}
                currency={currency}
                locale={locale}
                className="mt-1.5 block text-2xl font-extrabold text-ink"
              />
              <span className="mt-1 block text-xs text-ink-muted">{vatLabel}</span>
            </p>
          ) : (
            <span />
          )}
          <Link
            href={href}
            aria-label={`${ctaLabel}: ${name}`}
            className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-[14px] bg-terracotta px-[18px] text-base font-bold text-white transition-colors hover:bg-terracotta-deep"
          >
            {ctaLabel}
          </Link>
        </div>
      </div>
    </article>
  );
}
