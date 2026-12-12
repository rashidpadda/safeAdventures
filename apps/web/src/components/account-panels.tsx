'use client';

import { formatMoney } from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useRouter } from '@/i18n/routing';
import { Button } from './ui/button';

async function read<T>(path: string): Promise<T | null> {
  const response = await fetch(path, { credentials: 'include' });
  if (response.status === 401) return null;
  if (!response.ok) return null;
  return response.json();
}

export function AuthForm({ mode }: { mode: 'login' | 'register' | 'forgot' | 'reset' }) {
  const t = useTranslations('auth');
  const forms = useTranslations('forms');
  const router = useRouter();
  const [message, setMessage] = useState('');
  const token =
    typeof window === 'undefined'
      ? ''
      : (new URLSearchParams(window.location.search).get('token') ?? '');

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const path =
      mode === 'login'
        ? '/v1/auth/login'
        : mode === 'register'
          ? '/v1/auth/register'
          : mode === 'forgot'
            ? '/v1/auth/forgot'
            : '/v1/auth/reset';
    const body =
      mode === 'reset'
        ? { token: form.get('token') || token, password: form.get('password') }
        : mode === 'forgot'
          ? { email: form.get('email') }
          : mode === 'register'
            ? { name: form.get('name'), email: form.get('email'), password: form.get('password') }
            : { email: form.get('email'), password: form.get('password') };
    const response = await fetch(path, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      setMessage(mode === 'register' ? t('weak') : t('invalid'));
      return;
    }
    if (mode === 'login' || mode === 'register') {
      const wish = JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]') as string[];
      if (wish.length) {
        await fetch('/v1/me/wishlist', {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ slugs: wish }),
        });
      }
      router.push('/account');
      return;
    }
    setMessage(t('sent'));
  }

  const title =
    mode === 'login'
      ? t('loginTitle')
      : mode === 'register'
        ? t('registerTitle')
        : mode === 'forgot'
          ? t('forgotTitle')
          : t('resetTitle');
  return (
    <form className="mx-auto max-w-md space-y-3 px-4 py-16" onSubmit={onSubmit}>
      <h1 className="font-display text-5xl">{title}</h1>
      {mode === 'register' ? (
        <input
          name="name"
          required
          placeholder={forms('name')}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
      ) : null}
      {mode !== 'reset' ? (
        <input
          name="email"
          type="email"
          required
          placeholder={forms('email')}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
      ) : (
        <input
          name="token"
          defaultValue={token}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
      )}
      {mode !== 'forgot' ? (
        <input
          name="password"
          type="password"
          required
          placeholder={t('password')}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
      ) : null}
      {message ? <p className="text-sm text-ink-muted">{message}</p> : null}
      <Button type="submit" className="w-full">
        {mode === 'login'
          ? t('submitLogin')
          : mode === 'register'
            ? t('submitRegister')
            : mode === 'forgot'
              ? t('submitForgot')
              : t('submitReset')}
      </Button>
      <p className="text-sm">
        <Link href="/forgot">{t('forgot')}</Link>
      </p>
    </form>
  );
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

export function FindBookingForm() {
  const t = useTranslations('order');
  const router = useRouter();
  const [missing, setMissing] = useState(false);
  return (
    <form
      className="mx-auto max-w-md space-y-3 px-4 py-16"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const email = String(form.get('email'));
        const reference = String(form.get('reference'));
        const response = await fetch(
          `/v1/orders/lookup?email=${encodeURIComponent(email)}&reference=${encodeURIComponent(reference)}`,
        );
        if (!response.ok) {
          setMissing(true);
          return;
        }
        router.push(`/orders/${reference}?email=${encodeURIComponent(email)}`);
      }}
    >
      <h1 className="font-display text-5xl">{t('lookupTitle')}</h1>
      <p className="text-ink-muted">{t('lookupLead')}</p>
      <input
        name="email"
        type="email"
        required
        className="h-11 w-full rounded-2xl border border-sand-300 px-3"
      />
      <input
        name="reference"
        required
        className="h-11 w-full rounded-2xl border border-sand-300 px-3"
      />
      {missing ? <p className="text-sm text-danger">{t('missing')}</p> : null}
      <Button type="submit">{t('lookup')}</Button>
    </form>
  );
}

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

export function WishlistView({
  products,
}: {
  products: { slug: string; categorySlug: string; title: { en: string; ar: string } }[];
}) {
  const t = useTranslations('account');
  const locale = useLocale();
  const [slugs, setSlugs] = useState<string[]>([]);
  useEffect(() => {
    setSlugs(JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]') as string[]);
  }, []);
  const saved = products.filter((product) => slugs.includes(product.slug));
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-5xl">{t('wishlist')}</h1>
      {saved.length === 0 ? (
        <p className="mt-4 text-ink-muted">{t('emptyWish')}</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {saved.map((product) => (
            <li key={product.slug}>
              <Link href={`/${product.categorySlug}/${product.slug}`}>
                {locale === 'ar' ? product.title.ar : product.title.en}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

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
    void fetch('/v1/admin/summary', { credentials: 'include' }).then(async (response) => {
      if (!response.ok) {
        setDenied(true);
        return;
      }
      setData(await response.json());
      const list = await fetch('/v1/admin/orders', { credentials: 'include' });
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
                await fetch(`/v1/admin/orders/${order.id}/cancel`, {
                  method: 'POST',
                  credentials: 'include',
                });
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
