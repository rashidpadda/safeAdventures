import { ArrowRight, Check, Clock3, Star } from 'lucide-react';
import Image from 'next/image';
import type { CurrencyCode } from '@safeadventures/shared';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { photoSrc } from '@/lib/media';
import { Price } from './price';
import { WishHeart } from './wish-heart';

/** How many included items the card lists before "+N more included" (stacked cards: 3 ticks and a fourth line). */
const SHOWN = 4;
const SHOWN_STACKED = 3;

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
  stacked = false,
  rating,
  note,
  badgeStar = false,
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
  /** Always the vertical board card (category listing). Default: compact row below `md`, vertical from `md` (home). */
  stacked?: boolean;
  /**
   * Rating line, already formatted: `value` such as "4.9" and `reviews` such as "(386 reviews)".
   * `null` keeps an empty row so cards in a list with ratings stay aligned.
   */
  rating?: { value: string; reviews: string } | null;
  /** Optional fourth line without a tick, used instead of "+N more included" when there is no more. */
  note?: string;
  /** Star in front of the badge text ("Most popular"). */
  badgeStar?: boolean;
  priority?: boolean;
  className?: string;
}) {
  const shown = includes.slice(0, stacked ? SHOWN_STACKED : SHOWN);
  const more = includes.length - shown.length;
  // Stacked cards use the vertical board layout at every width; otherwise it starts at `md`.
  const v = stacked
    ? {
        card: 'flex-col rounded-2xl hover:shadow-[0_0_0_1px_var(--line),0_24px_44px_-22px_rgba(16,42,44,0.35)]',
        photo: 'h-[200px] w-full rounded-none sm:h-[216px]',
        badge: 'inline-flex',
        badgeSmall: 'hidden',
        body: 'px-[22px] pb-[22px] pt-5',
        meta: 'flex-wrap gap-y-1 text-[13px] font-semibold text-teal',
        clock: 'block',
        title: 'mt-3 text-xl leading-snug',
        clamp: 'line-clamp-2 md:min-h-[2lh]',
        dot: '',
        list: 'grid',
        foot: 'mt-auto pt-5',
        label: 'block whitespace-nowrap text-[13px] font-medium text-ink-muted',
        price: 'mt-1.5 block text-2xl leading-none',
        vat: 'block',
        cta: 'inline-flex h-12 w-full px-[18px] text-sm',
        side: 'hidden',
        reserve: 'block',
      }
    : {
        card: 'items-center gap-3.5 rounded-[26px] p-2.5 pe-3 md:flex-col md:items-stretch md:gap-0 md:rounded-2xl md:p-0 md:hover:shadow-[0_0_0_1px_var(--line),0_24px_44px_-22px_rgba(16,42,44,0.35)]',
        photo:
          'h-[108px] w-[92px] rounded-[18px] md:aspect-[16/10] md:h-auto md:w-full md:rounded-none',
        badge: 'hidden md:inline-flex',
        badgeSmall: 'md:hidden',
        body: 'md:px-5 md:pb-5 md:pt-5',
        meta: 'flex-wrap gap-y-0.5 md:gap-y-1 md:text-[13px] md:font-semibold md:text-teal',
        clock: 'hidden md:block',
        title:
          'mt-1 break-words text-base leading-[1.15] min-[390px]:text-[22px] md:mt-3 md:text-xl md:leading-snug',
        clamp: 'md:line-clamp-2 md:min-h-[2lh]',
        dot: 'max-md:hidden',
        list: 'hidden md:grid',
        foot: 'mt-1.5 md:mt-auto',
        label: 'block whitespace-nowrap text-[11.5px] font-semibold text-ink-muted md:text-xs',
        price: 'mt-1.5 block text-xl leading-none md:text-2xl',
        vat: 'hidden md:block',
        cta: 'hidden md:inline-flex md:h-12 md:w-full',
        side: 'md:hidden',
        reserve: 'hidden md:block',
      };
  return (
    <article
      className={cn(
        'relative flex h-full overflow-hidden bg-surface shadow-card transition-shadow',
        v.card,
        className,
      )}
    >
      <div className={cn('relative shrink-0 overflow-hidden', v.photo)}>
        <Image
          src={photoSrc(image)}
          alt=""
          fill
          priority={priority}
          sizes={
            stacked
              ? '(min-width:1280px) 30vw, (min-width:640px) 48vw, 100vw'
              : '(min-width:1280px) 30vw, (min-width:768px) 48vw, 92px'
          }
          className="object-cover"
        />
        {badge ? (
          <span
            className={cn(
              'absolute start-3 top-3 h-7 items-center gap-1.5 rounded-lg bg-terracotta-deep px-3 text-xs font-bold leading-none text-white',
              v.badge,
            )}
          >
            {badgeStar ? <Star className="h-3.5 w-3.5 fill-current" aria-hidden /> : null}
            {badge}
          </span>
        ) : null}
        {wish ? (
          <WishHeart
            slug={wish.slug}
            saveLabel={wish.save}
            savedLabel={wish.saved}
            className={cn(
              'absolute end-3 top-3 bg-white/90 shadow-card',
              stacked ? 'grid' : 'hidden md:grid',
            )}
          />
        ) : null}
      </div>
      <div className={cn('flex min-w-0 flex-1 flex-col', v.body)}>
        {badge ? (
          <span
            className={cn(
              'mb-1.5 w-fit rounded-md bg-terracotta-deep px-2 py-1 text-[10px] font-bold leading-none text-white',
              v.badgeSmall,
            )}
          >
            {badge}
          </span>
        ) : null}
        <p className={cn('flex items-center gap-x-2.5 text-xs font-medium text-ink-muted', v.meta)}>
          <Clock3 className={cn('h-3.5 w-3.5 shrink-0', v.clock)} aria-hidden />
          {meta.map((item, index) => (
            <span key={item} className="inline-flex items-center gap-2.5">
              {index > 0 ? (
                <span aria-hidden className={cn('h-1 w-1 rounded-full bg-ink-muted/50', v.dot)} />
              ) : null}
              {item}
            </span>
          ))}
        </p>
        <h3 className={cn('font-bold tracking-tight text-ink', v.title)}>
          {stacked ? (
            <Link href={href} className="-my-2.5 block py-2.5 hover:underline">
              <span className={v.clamp}>{name}</span>
            </Link>
          ) : (
            <span className={cn('block', v.clamp)}>{name}</span>
          )}
        </h3>
        {rating ? (
          <p className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold leading-none">
            <Star className="h-4 w-4 fill-amber text-amber" aria-hidden />
            <span dir="ltr">{rating.value}</span>
            <span className="font-medium text-ink-muted">{rating.reviews}</span>
          </p>
        ) : rating === null ? (
          <span aria-hidden className={cn('mt-2 h-4', v.reserve)} />
        ) : null}
        {shown.length || note ? (
          <ul
            className={cn(
              'mb-5 mt-4 gap-2.5 border-t border-line pt-4 text-sm font-medium text-ink/80',
              v.list,
            )}
          >
            {shown.map((line) => (
              <li key={line} className="flex items-center gap-2.5">
                <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
                {line}
              </li>
            ))}
            {more > 0 && moreIncluded ? (
              <li className="ps-[26px] font-semibold text-teal">{moreIncluded(more)}</li>
            ) : note ? (
              <li className="ps-[26px]">{note}</li>
            ) : null}
          </ul>
        ) : null}
        <div className={cn('flex flex-col items-stretch gap-3', v.foot)}>
          {priceMinor ? (
            <p className="leading-none">
              <span className={v.label}>{fromLabel}</span>
              <Price
                amountMinor={priceMinor}
                currency={currency}
                locale={locale}
                className={cn('whitespace-nowrap font-extrabold text-ink', v.price)}
                trim
              />
              <span className={cn('mt-1.5 text-xs text-ink-muted', v.vat)}>{vatLabel}</span>
            </p>
          ) : (
            <span />
          )}
          <Link
            href={href}
            aria-label={`${ctaLabel}: ${name}`}
            className={cn(
              'items-center justify-center whitespace-nowrap rounded-[14px] bg-terracotta px-[18px] text-base font-bold text-white transition-colors hover:bg-terracotta-deep',
              v.cta,
            )}
          >
            {ctaLabel}
          </Link>
        </div>
      </div>
      <div
        className={cn(
          'flex shrink-0 flex-col items-center justify-between gap-1 self-stretch',
          v.side,
        )}
      >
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
