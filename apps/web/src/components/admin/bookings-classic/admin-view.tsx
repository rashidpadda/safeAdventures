'use client';

/** The old bookings screen, kept until the Phase 2 bookings screens replace it (task P21). */
import { formatMoney } from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { authFetch } from '@/lib/session';

export function AdminView() {
  const t = useTranslations('admin');
  const locale = useLocale();
  const [data, setData] = useState<{
    bookingsToday: number;
    revenueTodayMinor: number;
    topProducts: { title: string; count: number }[];
  } | null>(null);
  const [orders, setOrders] = useState<
    { id: string; reference: string; email: string; status: string; totalMinor: number }[]
  >([]);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    void authFetch('/v1/admin/summary').then(async (response) => {
      if (!response.ok) {
        setDenied(true);
        return;
      }
      setData(await response.json());
      const list = await authFetch('/v1/admin/orders');
      if (list.ok) setOrders(await list.json());
    });
  }, []);

  if (denied) return <p className="px-4 py-16">{t('denied')}</p>;
  if (!data) return null;
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="font-display text-5xl">{t('title')}</h1>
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
      <h2 className="mt-8 font-display text-3xl">{t('orders')}</h2>
      <ul className="mt-3 divide-y divide-sand-300 rounded-3xl bg-surface">
        {orders.map((order) => (
          <li
            key={order.id}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
          >
            <span>
              {order.reference} · {order.email} · {order.status}
            </span>
            <button
              className="text-gold"
              onClick={async () => {
                await authFetch(`/v1/admin/orders/${order.id}/cancel`, { method: 'POST' });
                setOrders((current) =>
                  current.map((item) =>
                    item.id === order.id ? { ...item, status: 'refunded' } : item,
                  ),
                );
              }}
            >
              {t('cancel')}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
