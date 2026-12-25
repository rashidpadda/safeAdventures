'use client';

import { useLocale, useTranslations } from 'next-intl';
import { listText, text } from '@/lib/locale';
import { ExperiencePhoto } from './experience-photo';
import type { OrderData } from './order-view';

/**
 * "Your trips": from `md` each trip is a row (photo, title and guests, Date, Pickup, status pill);
 * on phones each trip stacks: title and pill, then Date, Pickup and Guests as label and value.
 * The pickup address is shown only when the order stores one.
 */
export function OrderTrips({ order }: { order: OrderData }) {
  const t = useTranslations('order');
  const locale = useLocale();
  const day = (iso: string) =>
    new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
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
  const booked = order.status === 'paid' || order.status === 'confirmed';
  const pill = booked
    ? t('tripConfirmed')
    : t(
        `tripStatus.${['pending_payment', 'cancelled', 'refunded'].includes(order.status) ? order.status : 'failed'}` as 'tripStatus.failed',
      );
  const label =
    'text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted rtl:tracking-normal';
  return (
    <section
      aria-labelledby="order-trips-title"
      className="rounded-3xl bg-surface p-5 shadow-card ring-1 ring-line sm:p-7"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="order-trips-title" className="text-xl font-extrabold text-ink">
          {t('tripsTitle')}
        </h2>
        {order.pickup ? (
          <p className="hidden text-sm text-ink-muted md:block">
            {t('pickupFrom', { place: order.pickup })}
          </p>
        ) : null}
      </div>
      <ul className="mt-4 grid gap-3">
        {order.items.map((item) => {
          const guests = listText(
            [
              item.pax.adult ? t('adults', { count: item.pax.adult }) : '',
              item.pax.child ? t('children', { count: item.pax.child }) : '',
              item.pax.infant ? t('infants', { count: item.pax.infant }) : '',
            ].filter(Boolean),
            locale,
          );
          const title = text(item.title, locale);
          return (
            <li key={item.id} className="rounded-2xl bg-stone p-4 md:p-3.5">
              {/* Phones */}
              <div className="md:hidden">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-base font-bold leading-snug text-ink">{title}</p>
                  <span className="shrink-0 rounded-full bg-success/15 px-2.5 py-1 text-xs font-bold text-success">
                    {pill}
                  </span>
                </div>
                <dl className="mt-3 grid gap-2 text-sm">
                  {[
                    [t('date'), day(item.date)],
                    [
                      t('pickup'),
                      order.pickup ? `${clock(item.slot)}, ${order.pickup}` : clock(item.slot),
                    ],
                    [t('guests'), guests],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4">
                      <dt className="text-ink-muted">{k}</dt>
                      <dd className="text-end font-semibold text-ink">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              {/* From md */}
              <div className="hidden items-center gap-4 md:flex">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-ink">
                  {item.imageKey ? (
                    <ExperiencePhoto kind={item.imageKey} title="" sizes="64px" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold leading-snug text-ink">{title}</p>
                  <p className="mt-0.5 text-sm text-ink-muted">{guests}</p>
                </div>
                <div className="w-[120px] shrink-0">
                  <p className={label}>{t('date')}</p>
                  <p className="mt-1 text-sm font-semibold text-ink">{day(item.date)}</p>
                </div>
                <div className="w-[130px] shrink-0">
                  <p className={label}>{t('pickup')}</p>
                  <p className="mt-1 text-sm font-semibold text-ink">{clock(item.slot)}</p>
                </div>
                <span className="shrink-0 rounded-full bg-success/15 px-3 py-1.5 text-xs font-bold text-success">
                  {pill}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
