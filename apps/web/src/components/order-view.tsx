'use client';

import { formatMoney } from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { FindBookingForm } from './account-panels';

export function OrderView({ reference, email }: { reference: string; email: string }) {
  const t = useTranslations('order');
  const locale = useLocale();
  const [order, setOrder] = useState<{
    status: string;
    reference: string;
    paymentMode?: string;
    items: { title: { en: string; ar: string }; date: string; slot: string; id: string }[];
    totals: { totalMinor: number };
    vouchers: { code: string }[];
  } | null>(null);

  useEffect(() => {
    void fetch(
      `/v1/orders/lookup?email=${encodeURIComponent(email)}&reference=${encodeURIComponent(reference)}`,
    )
      .then((response) => (response.ok ? response.json() : null))
      .then(setOrder);
  }, [email, reference]);

  if (!email) return <FindBookingForm />;
  if (!order) return <p className="px-4 py-16">{t('missing')}</p>;
  const statusKey = [
    'confirmed',
    'paid',
    'pending_payment',
    'cancelled',
    'refunded',
    'failed',
  ].includes(order.status)
    ? order.status === 'pending_payment'
      ? 'pending'
      : order.status
    : 'failed';
  const first = order.items[0];
  const calendar = first
    ? `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(first.title.en)}&dates=${first.date.replaceAll('-', '')}/${first.date.replaceAll('-', '')}&details=${encodeURIComponent(order.reference)}`
    : '#';
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-5xl">{t('title', { reference: order.reference })}</h1>
      <p className="mt-3 text-lg">{t(statusKey as 'confirmed')}</p>
      <p className="mt-2">{formatMoney(order.totals.totalMinor, 'AED', locale)}</p>
      {order.paymentMode === 'pay_on_arrival' && order.status !== 'cancelled' ? (
        <p className="mt-2 rounded-2xl bg-sand-100 p-4 text-sm">{t('payOnDay')}</p>
      ) : null}
      <ul className="mt-6 space-y-3">
        {order.items.map((item) => (
          <li key={item.id} className="rounded-3xl border border-sand-300 bg-surface p-4">
            <p className="font-semibold">{locale === 'ar' ? item.title.ar : item.title.en}</p>
            <p className="text-sm text-ink-muted">
              {item.date} · {item.slot} GST
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap gap-3">
        {order.vouchers.map((voucher) => (
          <a
            key={voucher.code}
            className="rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white"
            href={`/v1/vouchers/${voucher.code}/pdf?email=${encodeURIComponent(email)}&reference=${encodeURIComponent(reference)}`}
          >
            {t('voucher')}
          </a>
        ))}
        <a className="rounded-full border border-sand-300 px-4 py-2 text-sm" href={calendar}>
          {t('calendar')}
        </a>
      </div>
    </div>
  );
}
