'use client';

import { formatMoney } from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useRouter } from '@/i18n/routing';
import { Search } from 'lucide-react';
import { Button } from './ui/button';
import { Field, TextInput } from './ui/field';

export { AuthForm } from './auth-form';

export { AccountView } from './account-view';

type LookupProblem = 'email' | 'reference' | 'missing' | 'network' | null;

/** Find a booking by reference and email. Looks the order up first so a wrong pair stays on the page. */
export function FindBookingForm() {
  const t = useTranslations('findBooking.form');
  const router = useRouter();
  const [reference, setReference] = useState('');
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState<LookupProblem>(null);
  const [busy, setBusy] = useState(false);
  const fieldError = (field: 'email' | 'reference') =>
    problem === field
      ? t(`errors.${field}`)
      : problem === 'missing'
        ? field === 'reference'
          ? t('errors.missing')
          : null
        : null;
  return (
    <form
      noValidate
      className="rounded-3xl bg-surface p-5 shadow-card ring-1 ring-line sm:p-7"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const ref = reference.trim().toUpperCase();
        const mail = email.trim();
        if (!ref) return setProblem('reference');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) return setProblem('email');
        setProblem(null);
        setBusy(true);
        try {
          const response = await fetch(
            `/v1/orders/lookup?email=${encodeURIComponent(mail)}&reference=${encodeURIComponent(ref)}`,
          );
          if (!response.ok) {
            setProblem(response.status >= 500 ? 'network' : 'missing');
            return;
          }
          router.push(`/orders/${ref}?email=${encodeURIComponent(mail)}`);
        } catch {
          setProblem('network');
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="space-y-5">
        <Field
          id="find-reference"
          label={t('reference')}
          hint={t('referenceHint')}
          error={fieldError('reference')}
        >
          {(p) => (
            <TextInput
              {...p}
              name="reference"
              value={reference}
              onChange={(e) => setReference(e.currentTarget.value.toUpperCase())}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              dir="ltr"
              placeholder="SA-"
            />
          )}
        </Field>
        <Field id="find-email" label={t('email')} hint={t('emailHint')} error={fieldError('email')}>
          {(p) => (
            <TextInput
              {...p}
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.currentTarget.value)}
              autoComplete="email"
              dir="ltr"
            />
          )}
        </Field>
        {problem === 'network' ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {t('errors.network')}
          </p>
        ) : null}
        <Button type="submit" disabled={busy} className="h-12 w-full gap-2">
          <Search className="h-4 w-4" aria-hidden />
          {busy ? t('searching') : t('submit')}
        </Button>
      </div>
    </form>
  );
}

export { OrderView } from './order-view';

export { WishlistView } from './wishlist-view';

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
