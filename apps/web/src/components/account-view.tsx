'use client';

import { formatMoney } from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link } from '@/i18n/routing';
import { Button } from './ui/button';

async function read<T>(path: string): Promise<T | null> {
  const response = await fetch(path, { credentials: 'include' });
  if (!response.ok) return null;
  return response.json();
}

export function AccountView() {
  const t = useTranslations('account');
  const auth = useTranslations('auth');
  const locale = useLocale();
  const [profile, setProfile] = useState<{
    name: string;
    email: string;
    phone: string;
    wishlist: string[];
  } | null>(null);
  const [orders, setOrders] = useState<
    { reference: string; status: string; totals: { totalMinor: number } }[]
  >([]);

  useEffect(() => {
    void read<typeof profile>('/v1/me').then((value) => setProfile(value));
    void read<typeof orders>('/v1/me/orders').then((value) => setOrders(value ?? []));
  }, []);

  if (!profile) {
    return (
      <p className="px-4 py-16">
        <Link href="/login">{auth('loginTitle')}</Link>
      </p>
    );
  }
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-12">
      <h1 className="font-display text-5xl">{t('title')}</h1>
      <form
        className="space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          await fetch('/v1/me', {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name: form.get('name'), phone: form.get('phone') }),
          });
        }}
      >
        <h2 className="font-display text-3xl">{t('profile')}</h2>
        <input
          name="name"
          defaultValue={profile.name}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
        <input
          name="phone"
          defaultValue={profile.phone}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
        <Button type="submit">{t('save')}</Button>
      </form>
      <section>
        <h2 className="font-display text-3xl">{t('bookings')}</h2>
        {orders.length === 0 ? (
          <p className="mt-2 text-ink-muted">{t('none')}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {orders.map((order) => (
              <li key={order.reference}>
                <Link
                  href={`/orders/${order.reference}?email=${encodeURIComponent(profile.email)}`}
                >
                  {order.reference}
                </Link>
                <span className="ms-2 text-sm text-ink-muted">
                  {order.status} · {formatMoney(order.totals.totalMinor, 'AED', locale)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <button
        className="text-sm text-danger"
        onClick={async () => {
          await fetch('/v1/me', { method: 'DELETE', credentials: 'include' });
          window.location.href = `/${locale}`;
        }}
      >
        {auth('delete')}
      </button>
    </div>
  );
}
