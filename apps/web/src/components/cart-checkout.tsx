'use client';

import { formatMoney } from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useRouter } from '@/i18n/routing';
import { text } from '@/lib/locale';
import { Button } from './ui/button';

interface CartItem {
  id: string;
  title: { en: string; ar: string } | null;
  variantName: { en: string; ar: string } | null;
  date: string;
  slot: string;
  categorySlug: string | null;
  productSlug: string | null;
  quote: { ok: boolean; subtotalMinor: number };
  availability: { bookable: boolean };
}

interface CartPayload {
  items: CartItem[];
  promoCode: string | null;
  totals: { subtotalMinor: number; discountMinor: number; taxMinor: number; totalMinor: number };
}

export function CartView() {
  const t = useTranslations('cart');
  const locale = useLocale();
  const [cart, setCart] = useState<CartPayload | null>(null);
  const [code, setCode] = useState('');

  async function reload() {
    const response = await fetch('/v1/cart', { credentials: 'include' });
    if (response.ok) setCart(await response.json());
  }

  useEffect(() => {
    void reload();
  }, []);

  if (!cart) return null;
  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-display text-5xl">{t('title')}</h1>
        <p className="mt-4 text-ink-muted">{t('empty')}</p>
        <Button asChild className="mt-6" variant="cta">
          <Link href="/desert-safaris">{t('browse')}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 lg:grid-cols-[1fr_20rem]">
      <div>
        <h1 className="font-display text-5xl">{t('title')}</h1>
        <ul className="mt-6 space-y-4">
          {cart.items.map((item) => (
            <li key={item.id} className="rounded-3xl border border-sand-300 bg-white p-5">
              {item.productSlug && item.categorySlug ? (
                <Link
                  href={`/${item.categorySlug}/${item.productSlug}`}
                  className="font-display text-2xl"
                >
                  {text(item.title ?? undefined, locale)}
                </Link>
              ) : (
                <p className="font-display text-2xl">{text(item.title ?? undefined, locale)}</p>
              )}
              <p className="text-sm text-ink-muted">
                {text(item.variantName ?? undefined, locale)} · {item.date} · {item.slot}
              </p>
              {!item.quote.ok || !item.availability.bookable ? (
                <p className="mt-2 text-sm text-danger">{t('unavailable')}</p>
              ) : (
                <p className="mt-2">{formatMoney(item.quote.subtotalMinor, 'AED', locale)}</p>
              )}
              <button
                className="mt-3 text-sm text-brand-500"
                onClick={async () => {
                  await fetch(`/v1/cart/items/${item.id}`, {
                    method: 'DELETE',
                    credentials: 'include',
                  });
                  await reload();
                }}
              >
                {t('remove')}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <aside className="h-fit rounded-3xl border border-sand-300 bg-white p-5">
        <form
          className="flex gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            await fetch('/v1/cart/promo', {
              method: 'POST',
              credentials: 'include',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ code }),
            });
            await reload();
          }}
        >
          <label className="sr-only" htmlFor="promo">
            {t('promo')}
          </label>
          <input
            id="promo"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder={cart.promoCode ?? t('promo')}
            className="h-11 flex-1 rounded-full border border-sand-300 px-3"
          />
          <Button type="submit" size="sm">
            {t('apply')}
          </Button>
        </form>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt>{t('subtotal')}</dt>
            <dd>{formatMoney(cart.totals.subtotalMinor, 'AED', locale)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>{t('discount')}</dt>
            <dd>{formatMoney(cart.totals.discountMinor, 'AED', locale)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>{t('vat')}</dt>
            <dd>{formatMoney(cart.totals.taxMinor, 'AED', locale)}</dd>
          </div>
          <div className="flex justify-between text-base font-semibold">
            <dt>{t('total')}</dt>
            <dd>{formatMoney(cart.totals.totalMinor, 'AED', locale)}</dd>
          </div>
        </dl>
        <p className="mt-2 text-sm text-ink-muted">{t('aed')}</p>
        <Button asChild variant="cta" className="mt-4 w-full">
          <Link href="/checkout">{t('checkout')}</Link>
        </Button>
      </aside>
    </div>
  );
}

export function CheckoutForm() {
  const t = useTranslations('checkout');
  const locale = useLocale();
  const router = useRouter();
  const [error, setError] = useState('');
  const [others, setOthers] = useState(0);
  const [provider, setProvider] = useState<string>('pay_on_arrival');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetch('/v1/checkout/options')
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { provider?: string } | null) => {
        if (data?.provider) setProvider(data.provider);
      })
      .catch(() => undefined);
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const otherTravellers = Array.from({ length: others }, (_, index) => ({
      firstName: String(form.get(`first-${index}`) ?? ''),
      lastName: String(form.get(`last-${index}`) ?? ''),
    })).filter((traveller) => traveller.firstName && traveller.lastName);
    setBusy(true);
    setError('');
    const response = await fetch('/v1/checkout/start', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        contact: { name: form.get('name'), email: form.get('email'), phone: form.get('phone') },
        lead: { firstName: form.get('leadFirst'), lastName: form.get('leadLast') },
        otherTravellers,
        pickup: form.get('pickup') || undefined,
        requests: form.get('requests') || undefined,
        locale,
      }),
    }).catch(() => null);
    const data = response ? await response.json().catch(() => ({})) : {};
    if (!response?.ok) {
      setBusy(false);
      setError(t('failed'));
      return;
    }
    const email = encodeURIComponent(String(form.get('email')));
    if (data.payment?.provider === 'stripe' && data.payment.checkoutUrl) {
      window.location.assign(data.payment.checkoutUrl);
      return;
    }
    if (data.payment?.provider === 'pay_on_arrival' && data.reference) {
      router.push(`/orders/${data.reference}?email=${email}`);
      return;
    }
    if (data.payment?.provider === 'dev') {
      const confirmed = await fetch('/v1/payments/dev/confirm', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ paymentId: data.payment.id }),
      });
      const order = await confirmed.json();
      router.push(`/orders/${order.reference}?email=${email}`);
      return;
    }
    setBusy(false);
    setError(t('failed'));
  }

  const note = provider === 'stripe' ? t('stripe') : provider === 'dev' ? t('dev') : t('arrival');
  const label = provider === 'stripe' ? t('pay') : t('reserve');

  return (
    <form className="mx-auto max-w-xl space-y-4 px-4 py-12" onSubmit={onSubmit}>
      <h1 className="font-display text-5xl">{t('title')}</h1>
      <p className="rounded-2xl bg-sand-100 p-4 text-sm text-ink-muted">{note}</p>
      <fieldset className="space-y-3 rounded-3xl border border-sand-300 bg-white p-5">
        <legend className="font-semibold">{t('contact')}</legend>
        <input
          name="name"
          required
          placeholder={t('name')}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
        <input
          name="email"
          type="email"
          required
          placeholder={t('email')}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
        <input
          name="phone"
          required
          placeholder={t('phone')}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
      </fieldset>
      <fieldset className="space-y-3 rounded-3xl border border-sand-300 bg-white p-5">
        <legend className="font-semibold">{t('lead')}</legend>
        <input
          name="leadFirst"
          required
          placeholder={t('first')}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
        <input
          name="leadLast"
          required
          placeholder={t('last')}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
      </fieldset>
      <div>
        <p className="font-semibold">{t('others')}</p>
        {Array.from({ length: others }, (_, index) => (
          <div key={index} className="mt-2 grid grid-cols-2 gap-2">
            <input
              name={`first-${index}`}
              placeholder={t('first')}
              className="h-11 rounded-2xl border border-sand-300 px-3"
            />
            <input
              name={`last-${index}`}
              placeholder={t('last')}
              className="h-11 rounded-2xl border border-sand-300 px-3"
            />
          </div>
        ))}
        <button
          type="button"
          className="mt-2 text-sm text-brand-500"
          onClick={() => setOthers((value) => value + 1)}
        >
          {t('addTraveller')}
        </button>
      </div>
      <input
        name="pickup"
        placeholder={t('pickup')}
        className="h-11 w-full rounded-2xl border border-sand-300 px-3"
      />
      <textarea
        name="requests"
        placeholder={t('requests')}
        className="min-h-24 w-full rounded-2xl border border-sand-300 px-3 py-2"
      />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" variant="cta" className="w-full" disabled={busy}>
        {busy ? t('working') : label}
      </Button>
    </form>
  );
}
