'use client';

import { formatMoney, type CancellationPolicy, type Localized } from '@safeadventures/shared';
import { CalendarDays, Car, Check, Pencil, Trash2, Users } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { cancelUntil } from '@/lib/cancel-until';
import { cancellationLabel } from '@/lib/cancellation-label';
import { listText, text } from '@/lib/locale';
import { ExperiencePhoto } from './experience-photo';

export interface CartLineItem {
  id: string;
  title: Localized | null;
  variantName: Localized | null;
  date: string;
  slot: string;
  pax: { adult: number; child: number; infant: number };
  imageKey: string | null;
  categorySlug: string | null;
  productSlug: string | null;
  quote: {
    ok: boolean;
    errors?: string[];
    subtotalMinor: number;
    lines?: { code: string; qty: number; unitMinor: number; totalMinor: number }[];
  };
  availability: { bookable: boolean };
}

/**
 * One cart line: photo, title, option, date / pickup / guests, the price breakdown from the quote,
 * the cancellation line from the product policy, Edit (back to the product) and Remove. On phones
 * the line total moves to the bottom of the card. Amounts keep two decimals.
 */
export function CartLine({
  item,
  policy,
  addonNames,
  onRemove,
  removing,
}: {
  item: CartLineItem;
  /** The product's cancellation policy, when known; without it no cancellation line is shown. */
  policy?: CancellationPolicy;
  /** Add-on names by id, from the product. */
  addonNames: Record<string, Localized>;
  onRemove: () => void;
  removing?: boolean;
}) {
  const t = useTranslations('cart.line');
  const label = useTranslations('product.cancellationLabel');
  const locale = useLocale();
  const title = text(item.title ?? undefined, locale);
  const ok = item.quote.ok && item.availability.bookable;
  const money = (minor: number) => formatMoney(minor, 'AED', locale);
  const day = (iso: string, long: boolean) =>
    new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      ...(long ? { year: 'numeric' } : {}),
      timeZone: 'UTC',
    }).format(new Date(`${iso}T00:00:00Z`));
  const clock = (hhmm: string) => {
    const [h = '0', m = '0'] = hhmm.split(':');
    return new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(1970, 0, 1, Number(h), Number(m))));
  };

  const guests = listText(
    [
      item.pax.adult ? t('adults', { count: item.pax.adult }) : '',
      item.pax.child ? t('children', { count: item.pax.child }) : '',
      item.pax.infant ? t('infants', { count: item.pax.infant }) : '',
    ].filter(Boolean),
    locale,
  );

  const lineLabel = (code: string, qty: number) => {
    if (code === 'adult') return t('adults', { count: qty });
    if (code === 'child') return t('children', { count: qty });
    if (code === 'infant') return t('infants', { count: qty });
    if (code === 'vehicle') return t('vehicle');
    const name = addonNames[code.replace(/^addon:/, '')];
    return `${name ? text(name, locale) : t('addon')} × ${qty}`;
  };

  const until = cancelUntil(policy, item.date, item.slot);
  const cancellation = until
    ? t('freeUntil', { time: clock(until.time), date: day(until.date, false) })
    : policy
      ? (() => {
          const l = cancellationLabel(policy);
          return label(l.key, l.values);
        })()
      : null;
  const free = Boolean(until);
  const href =
    item.productSlug && item.categorySlug ? `/${item.categorySlug}/${item.productSlug}` : null;
  const action =
    'inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-terracotta-deep hover:underline';

  return (
    <article className="rounded-2xl bg-surface p-4 shadow-card ring-1 ring-line lg:grid lg:grid-cols-[168px_minmax(0,1fr)] lg:gap-[22px] lg:p-5">
      <div className="flex gap-3.5 lg:contents">
        <div className="relative h-[84px] w-[84px] shrink-0 overflow-hidden rounded-xl bg-ink lg:h-full lg:min-h-[150px] lg:w-full lg:rounded-2xl">
          {item.imageKey ? (
            <ExperiencePhoto kind={item.imageKey} title="" sizes="(min-width:1024px) 168px, 84px" />
          ) : null}
        </div>
        <div className="min-w-0 flex-1 lg:hidden">
          <h2 className="text-lg font-bold leading-snug text-ink">{title}</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {text(item.variantName ?? undefined, locale)}
          </p>
        </div>
      </div>

      <div className="min-w-0">
        <div className="hidden justify-between gap-4 lg:flex">
          <div className="min-w-0">
            {href ? (
              <h2 className="text-xl font-bold leading-snug text-ink">
                <Link href={href} className="-my-2.5 block py-2.5 hover:underline">
                  {title}
                </Link>
              </h2>
            ) : (
              <h2 className="text-xl font-bold leading-snug text-ink">{title}</h2>
            )}
            <p className="mt-1 text-sm text-ink-muted">
              {text(item.variantName ?? undefined, locale)}
            </p>
          </div>
          {ok ? (
            <p className="whitespace-nowrap text-lg font-extrabold text-ink">
              {money(item.quote.subtotalMinor)}
            </p>
          ) : null}
        </div>

        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink/80 lg:mt-2.5">
          <li className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
            {day(item.date, true)}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Car className="h-4 w-4 shrink-0" aria-hidden />
            {t('pickup', { time: clock(item.slot) })}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Users className="h-4 w-4 shrink-0" aria-hidden />
            {guests}
          </li>
        </ul>

        {ok ? (
          <ul className="mt-3.5 grid gap-1.5 rounded-xl bg-stone p-3.5 text-sm text-ink lg:mt-3.5">
            {(item.quote.lines ?? []).map((line) => (
              <li key={line.code} className="flex justify-between gap-3">
                <span>
                  {lineLabel(line.code, line.qty)}
                  {line.code === 'adult' || line.code === 'child' || line.code === 'infant'
                    ? ` × ${money(line.unitMinor)}`
                    : ''}
                </span>
                <b className="whitespace-nowrap">{money(line.totalMinor)}</b>
              </li>
            ))}
          </ul>
        ) : (
          <p role="alert" className="mt-3.5 text-sm font-medium text-danger">
            {t(item.quote.errors?.includes('ADDON_UNKNOWN') ? 'extraGone' : 'unavailable')}
          </p>
        )}

        <div className="lg:mt-3 lg:flex lg:items-center lg:justify-between lg:gap-4">
          {cancellation ? (
            <p
              className={`mt-3.5 flex min-w-0 items-center gap-1.5 lg:mt-0 text-sm font-medium ${free ? 'text-success' : 'text-ink-muted'}`}
            >
              {free ? <Check className="h-4 w-4 shrink-0" strokeWidth={3} aria-hidden /> : null}
              {cancellation}
            </p>
          ) : null}

          <div className="mt-2 flex items-center justify-between gap-4 border-t border-line pt-1 lg:mt-0 lg:shrink-0 lg:border-0 lg:pt-0">
            <div className="flex items-center gap-[18px]">
              {href ? (
                <Link href={href} className={action}>
                  <Pencil className="h-4 w-4" aria-hidden />
                  {t('edit')}
                </Link>
              ) : null}
              <button
                type="button"
                onClick={onRemove}
                disabled={removing}
                className={`${action} text-ink-muted disabled:opacity-50`}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
                {t('remove')}
              </button>
            </div>
          </div>
          {ok ? (
            <p className="whitespace-nowrap text-lg font-extrabold text-ink lg:hidden">
              {money(item.quote.subtotalMinor)}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
