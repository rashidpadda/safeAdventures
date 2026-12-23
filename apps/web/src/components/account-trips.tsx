'use client';

import { listText } from '@/lib/locale';
import { formatMoney } from '@safeadventures/shared';
import { CalendarDays, Clock, MapPin, Users } from 'lucide-react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/i18n/routing';
import { cancelUntil } from '@/lib/cancel-until';
import { photoSrc } from '@/lib/media';
import { daysToGo, firstStart, tripGroup } from '@/lib/trip-dates';
import { CancelDialog } from './cancel-dialog';
import { useAccount, type AccountOrder } from './account-shell';
import { useSiteSettings, WhatsAppLink } from './site-settings';
import { Button } from './ui/button';
import { cn } from '@/lib/cn';

function useFormat() {
  const locale = useLocale();
  const pick = (value: { en: string; ar: string }) => (locale === 'ar' ? value.ar : value.en);
  const day = (iso: string, long = false) =>
    new Intl.DateTimeFormat(locale, {
      weekday: long ? 'short' : undefined,
      day: 'numeric',
      month: 'short',
      year: long ? undefined : 'numeric',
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
  const money = (minor: number) => formatMoney(minor, 'AED', locale);
  return { pick, day, clock, money };
}

function guestsText(
  t: ReturnType<typeof useTranslations>,
  pax: { adult: number; child: number; infant: number },
  locale: string,
) {
  return listText(
    [
      pax.adult ? t('adults', { count: pax.adult }) : '',
      pax.child ? t('children', { count: pax.child }) : '',
      pax.infant ? t('infants', { count: pax.infant }) : '',
    ].filter(Boolean),
    locale,
  );
}

function Pill({ tone, children }: { tone: 'green' | 'grey' | 'red'; children: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-7 items-center rounded-full px-3 text-xs font-bold',
        tone === 'green' && 'bg-success/15 text-success',
        tone === 'grey' && 'bg-stone text-ink-muted',
        tone === 'red' && 'bg-danger/10 text-danger',
      )}
    >
      {children}
    </span>
  );
}

function UpcomingCard({ order, onChanged }: { order: AccountOrder; onChanged: () => void }) {
  const locale = useLocale();
  const t = useTranslations('accountTrips');
  const o = useTranslations('order');
  const { pick, day, clock, money } = useFormat();
  const { contact } = useSiteSettings();
  const { profile } = useAccount();
  const [cancelling, setCancelling] = useState(false);
  const item = order.items[0];
  if (!item) return null;
  const days = daysToGo(item.date, new Date());
  const free = cancelUntil(item.cancellation, item.date, item.slot);
  const showFree = free !== null && free.at.getTime() > Date.now();
  const unpaid = order.paymentMode === 'pay_on_arrival';
  const more = order.items.length - 1;
  return (
    <article className="overflow-hidden rounded-3xl bg-surface shadow-card ring-1 ring-line md:flex">
      <div className="relative h-40 shrink-0 bg-stone md:h-auto md:w-[260px]">
        {item.imageKey ? (
          <Image
            src={photoSrc(item.imageKey)}
            alt=""
            fill
            sizes="(min-width: 768px) 260px, 100vw"
            className="object-cover"
          />
        ) : null}
        {days !== null && days >= 0 ? (
          <span className="absolute start-3 top-3 rounded-full bg-ink px-3 py-1 text-xs font-bold text-surface">
            {t('inDays', { count: days })}
          </span>
        ) : null}
      </div>
      <div className="min-w-0 flex-1 p-5 lg:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold leading-tight text-ink">{pick(item.title)}</h2>
            <p className="mt-1 text-sm text-ink-muted">
              {t('booking')}{' '}
              <span dir="ltr" className="inline-block font-semibold text-ink">
                {order.reference}
              </span>{' '}
              ·{' '}
              {unpaid
                ? t('payOnDay', { amount: money(order.totals.totalMinor) })
                : t('paid', { amount: money(order.totals.totalMinor) })}
            </p>
          </div>
          <Pill tone="green">{o('tripConfirmed')}</Pill>
        </div>
        <ul className="mt-4 grid gap-2 text-sm text-ink sm:grid-cols-2">
          <li className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
            {day(item.date, true)}
          </li>
          <li className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
            <span dir="ltr">{clock(item.slot)}</span>
          </li>
          {order.pickup ? (
            <li className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
              {order.pickup}
            </li>
          ) : null}
          <li className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
            {guestsText(o, item.pax, locale)}
          </li>
        </ul>
        {more > 0 ? (
          <p className="mt-2 text-sm text-ink-muted">{t('more', { count: more })}</p>
        ) : null}
        {showFree ? (
          <p className="mt-3 text-sm font-semibold text-success">
            {t('freeUntil', { time: clock(free.time), date: day(free.date, true) })}
          </p>
        ) : null}
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Button asChild className="h-11">
            <Link href={`/orders/${order.reference}?email=${encodeURIComponent(profile.email)}`}>
              {t('voucher')}
            </Link>
          </Button>
          {contact.whatsapp.trim() ? (
            <Button asChild variant="ghost" className="h-11 bg-stone text-ink hover:bg-line">
              <WhatsAppLink
                message={t('changeMessage', { reference: order.reference, date: day(item.date) })}
              >
                {t('changeDate')}
              </WhatsAppLink>
            </Button>
          ) : null}
          <Button variant="outline" className="h-11" onClick={() => setCancelling(true)}>
            <span className="md:hidden">{t('cancelBooking')}</span>
            <span className="hidden md:inline">{t('cancel')}</span>
          </Button>
        </div>
        <CancelDialog
          order={order}
          open={cancelling}
          onOpenChange={setCancelling}
          onCancelled={onChanged}
        />
      </div>
    </article>
  );
}

function PastRow({ order }: { order: AccountOrder }) {
  const locale = useLocale();
  const t = useTranslations('accountTrips');
  const o = useTranslations('order');
  const { pick, day } = useFormat();
  const item = order.items[0];
  if (!item) return null;
  const cancelled = order.status === 'cancelled' || order.status === 'refunded';
  return (
    <li className="flex items-center gap-3.5 py-4">
      <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-stone">
        {item.imageKey ? (
          <Image src={photoSrc(item.imageKey)} alt="" fill sizes="56px" className="object-cover" />
        ) : null}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-ink">{pick(item.title)}</p>
        <p className="mt-0.5 text-[13px] text-ink-muted">
          {day(item.date)} · {guestsText(o, item.pax, locale)} ·{' '}
          <span dir="ltr" className="inline-block">
            {order.reference}
          </span>
        </p>
        <div className="mt-1.5 sm:hidden">
          <Pill tone={cancelled ? 'red' : 'grey'}>
            {cancelled ? t('cancelledRefunded') : t('completed')}
          </Pill>
        </div>
      </div>
      <div className="hidden shrink-0 sm:block">
        <Pill tone={cancelled ? 'red' : 'grey'}>
          {cancelled ? t('cancelledRefunded') : t('completed')}
        </Pill>
      </div>
      {item.productSlug && item.categorySlug ? (
        <Link
          href={`/${item.categorySlug}/${item.productSlug}`}
          className="inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-bold text-terracotta-deep underline underline-offset-4"
        >
          {t('bookAgain')}
        </Link>
      ) : null}
    </li>
  );
}

/**
 * Bookings tab: greeting with days to the next trip, Upcoming/Past pills, one card per upcoming
 * booking and a list of past trips. Reviews, "Download all receipts" and a change-date flow do not
 * exist (Q24, Q7, Q11): "Change date" opens a WhatsApp message instead.
 */
export function AccountTrips() {
  const t = useTranslations('accountTrips');
  const { profile, orders, reload } = useAccount();
  const [view, setView] = useState<'upcoming' | 'past'>('upcoming');
  const now = new Date();
  const upcoming = orders
    .filter((order) => tripGroup(order, now) === 'upcoming')
    .sort((a, b) => (firstStart(a)?.getTime() ?? 0) - (firstStart(b)?.getTime() ?? 0));
  const past = orders
    .filter((order) => ['completed', 'cancelled'].includes(tripGroup(order, now)))
    .sort((a, b) => (firstStart(b)?.getTime() ?? 0) - (firstStart(a)?.getTime() ?? 0));
  const first = profile.name.split(/\s+/)[0] ?? profile.name;
  const next = upcoming[0]?.items[0];
  const days = next ? daysToGo(next.date, now) : null;
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-terracotta-deep rtl:tracking-normal">
            {t('kicker')}
          </p>
          <h1 className="mt-2 text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink lg:text-[40px]">
            {days !== null && days >= 0
              ? t('hiDays', { name: first, days })
              : t('hi', { name: first })}
          </h1>
        </div>
        <Button
          asChild
          variant="ghost"
          className="hidden h-12 bg-stone text-ink hover:bg-line lg:inline-flex"
        >
          <Link href="/find-booking">{t('findGuest')}</Link>
        </Button>
      </div>

      <div role="group" aria-label={t('trips')} className="mt-6 flex gap-2">
        {(['upcoming', 'past'] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={view === key}
            onClick={() => setView(key)}
            className={cn(
              'inline-flex min-h-11 items-center rounded-full px-5 text-sm font-bold ring-1',
              view === key
                ? 'bg-ink text-surface ring-ink'
                : 'bg-surface text-ink ring-line-strong hover:bg-stone',
            )}
          >
            {t(key)} · {key === 'upcoming' ? upcoming.length : past.length}
          </button>
        ))}
      </div>

      {view === 'upcoming' ? (
        upcoming.length === 0 ? (
          <div className="mt-6 rounded-3xl bg-surface p-8 text-center shadow-card ring-1 ring-line">
            <p className="text-lg font-extrabold text-ink">{t('noUpcoming')}</p>
            <p className="mt-1.5 text-[15px] text-ink-muted">{t('noUpcomingText')}</p>
            <Button asChild className="mt-5 h-12">
              <Link href="/desert-safaris">{t('browse')}</Link>
            </Button>
          </div>
        ) : (
          <div className="mt-6 grid gap-5">
            {upcoming.map((order) => (
              <UpcomingCard key={order.id} order={order} onChanged={reload} />
            ))}
          </div>
        )
      ) : past.length === 0 ? (
        <p className="mt-6 text-[15px] text-ink-muted">{t('noPast')}</p>
      ) : (
        <section
          aria-labelledby="past-trips"
          className="mt-6 rounded-3xl bg-surface p-5 shadow-card ring-1 ring-line lg:p-6"
        >
          <h2 id="past-trips" className="text-lg font-extrabold text-ink">
            {t('past')}
          </h2>
          <ul className="mt-1 divide-y divide-line">
            {past.map((order) => (
              <PastRow key={order.id} order={order} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
