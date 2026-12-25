'use client';

/** The old bookings screen, kept until the Phase 2 bookings screens replace it (task P21). */
import { formatMoney } from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { authFetch } from '@/lib/session';
import { BookingRow, type ClassicOrder } from './booking-row';

interface Summary {
  bookingsToday: number;
  revenueTodayMinor: number;
  topProducts: { title: string; count: number }[];
}

export function AdminView() {
  const t = useTranslations('admin');
  const locale = useLocale();
  /** Null: this staff member may not see the figures. Undefined: not loaded yet. */
  const [data, setData] = useState<Summary | null>();
  const [orders, setOrders] = useState<ClassicOrder[]>([]);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    void (async () => {
      const summary = await authFetch('/v1/admin/summary');
      // 403 is a role without the revenue figures: the bookings are still theirs to see.
      if (!summary.ok && summary.status !== 403) return setDenied(true);
      const list = await authFetch('/v1/admin/orders');
      if (!list.ok) return setDenied(true);
      setOrders(await list.json());
      setData(summary.ok ? await summary.json() : null);
    })();
  }, []);

  if (denied) return <p className="px-4 py-16">{t('denied')}</p>;
  if (data === undefined) return null;
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="font-display text-5xl">{t('title')}</h1>
      {data && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <article className="rounded-3xl bg-surface p-5">
            <p className="text-sm text-ink-muted">{t('today')}</p>
            <p className="font-display text-4xl">{data.bookingsToday}</p>
          </article>
          <article className="rounded-3xl bg-surface p-5">
            <p className="text-sm text-ink-muted">{t('revenue')}</p>
            <p className="font-display text-4xl">
              {formatMoney(data.revenueTodayMinor, 'AED', locale)}
            </p>
          </article>
        </div>
      )}
      <h2 className="mt-8 font-display text-3xl">{t('orders')}</h2>
      <ul className="mt-3 divide-y divide-sand-300 rounded-3xl bg-surface">
        {orders.map((order) => (
          <BookingRow key={order.id} order={order} />
        ))}
      </ul>
    </div>
  );
}
