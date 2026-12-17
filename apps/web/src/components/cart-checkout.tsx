'use client';

import { formatMoney, type CancellationPolicy, type Localized } from '@safeadventures/shared';
import { ArrowLeft, Lock, MessageCircle, ShieldCheck } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useRouter } from '@/i18n/routing';
import { cancelUntil } from '@/lib/cancel-until';
import { CartEmpty } from './cart-empty';
import { CartLine, type CartLineItem } from './cart-line';
import { CartUpsells, type UpsellOffer } from './cart-upsells';
import { CheckoutSteps } from './checkout-steps';
import { HoldTimer } from './hold-timer';
import { OrderSummary } from './order-summary';
import { useSiteSettings, whatsappHref } from './site-settings';
import { Button } from './ui/button';

type CartItem = CartLineItem & {
  productId: string;
  variantId: string;
  addons: { id: string; qty: number }[];
};

interface CartPayload {
  items: CartItem[];
  promoCode: string | null;
  totals: { subtotalMinor: number; discountMinor: number; taxMinor: number; totalMinor: number };
}

/** What the cart needs from each booked product: its cancellation policy and add-ons. */
interface ProductInfo {
  policy?: CancellationPolicy;
  addons: { id: string; name: Localized; priceMinor: number; perPax: boolean }[];
}

/** Upsells stay off until the owner approves them (Q27). */
const UPSELLS_ON = process.env.NEXT_PUBLIC_CART_UPSELLS === 'true';

export function CartView() {
  const t = useTranslations('cart');
  const locale = useLocale();
  const settings = useSiteSettings();
  const [cart, setCart] = useState<CartPayload | null>(null);
  const [info, setInfo] = useState<Record<string, ProductInfo>>({});
  const [promoInvalid, setPromoInvalid] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  // `failed` is set when the cart could not be read; the first load shows a loading state.
  const [failed, setFailed] = useState(false);

  async function reload() {
    try {
      const response = await fetch('/v1/cart', { credentials: 'include' });
      if (!response.ok) throw new Error(String(response.status));
      setCart(await response.json());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  // The cart payload has no policy or add-ons: read them once per booked product.
  const slugs = [
    ...new Set((cart?.items ?? []).map((item) => item.productSlug).filter(Boolean)),
  ].join(',');
  useEffect(() => {
    for (const slug of slugs.split(',').filter(Boolean)) {
      if (info[slug]) continue;
      void fetch(`/v1/catalog/products/${slug}`)
        .then((response) => (response.ok ? response.json() : null))
        .then(
          (
            product: { cancellation?: CancellationPolicy; addons?: ProductInfo['addons'] } | null,
          ) => {
            if (product)
              setInfo((current) => ({
                ...current,
                [slug]: { policy: product.cancellation, addons: product.addons ?? [] },
              }));
          },
        )
        .catch(() => undefined);
    }
    // `info` is only read to skip slugs that are already loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slugs]);

  // Phones have a sticky bar here: the floating WhatsApp button steps aside.
  useEffect(() => {
    document.body.setAttribute('data-book-bar', '');
    return () => document.body.removeAttribute('data-book-bar');
  }, []);

  if (!cart) {
    return (
      <>
        <CheckoutSteps current={1} />
        <div className="mx-auto max-w-[1320px] px-5 py-10 sm:px-10 lg:py-16">
          <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink lg:text-[44px]">
            {t('title')}
          </h1>
          {failed ? (
            <div
              role="alert"
              className="mt-6 max-w-[560px] rounded-2xl bg-surface p-6 shadow-card ring-1 ring-line"
            >
              <p className="text-[15px] leading-relaxed text-ink">{t('loadFailed')}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button type="button" variant="primary" onClick={() => void reload()}>
                  {t('retry')}
                </Button>
                <Button asChild variant="outline">
                  <Link href="/desert-safaris">{t('keepBrowsing')}</Link>
                </Button>
              </div>
            </div>
          ) : (
            <p role="status" className="mt-6 text-[15px] text-ink-muted">
              {t('loading')}
            </p>
          )}
        </div>
      </>
    );
  }
  if (cart.items.length === 0) {
    return (
      <>
        <CheckoutSteps current={1} />
        <div className="mx-auto max-w-[1320px] px-5 py-10 sm:px-10 lg:py-16">
          <h1 className="sr-only">{t('title')}</h1>
          <CartEmpty browseHref="/desert-safaris" />
        </div>
      </>
    );
  }

  const seats = cart.items.reduce(
    (sum, item) => (item.quote.ok ? sum + item.pax.adult + item.pax.child : sum),
    0,
  );
  const hasDeadline = cart.items.some((item) => {
    const policy = info[item.productSlug ?? '']?.policy;
    return cancelUntil(policy, item.date, item.slot) !== null;
  });
  const offers: UpsellOffer[] = UPSELLS_ON
    ? cart.items.flatMap((item) =>
        (info[item.productSlug ?? '']?.addons ?? [])
          .filter((addon) => !item.addons.some((chosen) => chosen.id === addon.id))
          .map((addon) => ({
            itemId: item.id,
            addonId: addon.id,
            name: addon.name,
            priceMinor: addon.priceMinor,
            perPax: addon.perPax,
          })),
      )
    : [];
  const whatsappNumber = settings.contact.whatsapp;

  async function removeItem(id: string) {
    setBusy(id);
    await fetch(`/v1/cart/items/${id}`, { method: 'DELETE', credentials: 'include' });
    await reload();
    window.dispatchEvent(new Event('sa-cart'));
    setBusy(null);
  }

  async function applyPromo(code: string) {
    setBusy('promo');
    const response = await fetch('/v1/cart/promo', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    setPromoInvalid(!response.ok);
    await reload();
    setBusy(null);
  }

  async function removePromo() {
    setBusy('promo');
    await fetch('/v1/cart/promo', { method: 'DELETE', credentials: 'include' });
    setPromoInvalid(false);
    await reload();
    setBusy(null);
  }

  async function addOffer(offer: UpsellOffer) {
    const item = cart?.items.find((row) => row.id === offer.itemId);
    if (!item) return;
    setBusy(`${offer.itemId}:${offer.addonId}`);
    await fetch(`/v1/cart/items/${item.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        productId: item.productId,
        variantId: item.variantId,
        date: item.date,
        slot: item.slot,
        pax: item.pax,
        addons: [...item.addons, { id: offer.addonId, qty: 1 }],
      }),
    });
    await reload();
    setBusy(null);
  }

  const summary = (
    <OrderSummary
      totals={cart.totals}
      promoCode={cart.promoCode}
      promoInvalid={promoInvalid}
      promoBusy={busy === 'promo'}
      onApplyPromo={(code) => void applyPromo(code)}
      onRemovePromo={() => void removePromo()}
      checkout={{ href: '/checkout', desktopOnly: true }}
    />
  );

  return (
    <>
      <CheckoutSteps current={1} />
      <div className="mx-auto max-w-[1320px] px-5 pb-0 pt-8 sm:px-10 lg:pb-24 lg:pt-10">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-10">
          <div className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
              <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink lg:text-[44px]">
                {t('title')}
              </h1>
              <p className="text-sm text-ink-muted">
                {t('count', { trips: cart.items.length, seats })}
              </p>
            </div>
            <div className="mt-5">
              <HoldTimer />
            </div>
            <ul className="mt-5 grid gap-4">
              {cart.items.map((item) => {
                const product = info[item.productSlug ?? ''];
                const names: Record<string, Localized> = Object.fromEntries(
                  (product?.addons ?? []).map((addon) => [addon.id, addon.name]),
                );
                return (
                  <li key={item.id}>
                    <CartLine
                      item={item}
                      policy={product?.policy}
                      addonNames={names}
                      removing={busy === item.id}
                      onRemove={() => void removeItem(item.id)}
                    />
                  </li>
                );
              })}
            </ul>
            <CartUpsells offers={offers} busyKey={busy} onAdd={(offer) => void addOffer(offer)} />
            <Link
              href="/desert-safaris"
              className="mt-6 hidden min-h-11 items-center gap-2 text-[15px] font-bold text-terracotta-deep hover:underline lg:inline-flex"
            >
              <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
              {t('keepBrowsing')}
            </Link>
          </div>

          <aside className="mt-6 grid grid-cols-1 gap-4 lg:sticky lg:top-[calc(var(--header-h)+16px)] lg:mt-0">
            {summary}
            <ul className="grid gap-4 px-1 lg:rounded-2xl lg:bg-surface lg:p-[22px] lg:shadow-card lg:ring-1 lg:ring-line">
              <li className="flex gap-3">
                <Lock className="h-5 w-5 shrink-0 text-success" aria-hidden />
                <span>
                  <span className="block text-[15px] font-bold text-ink">
                    {t('reassure.secure')}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-ink-muted">
                    {t('reassure.secureText')}
                  </span>
                </span>
              </li>
              {hasDeadline ? (
                <li className="flex gap-3">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-success" aria-hidden />
                  <span>
                    <span className="block text-[15px] font-bold text-ink">
                      {t('reassure.cancel')}
                    </span>
                    <span className="mt-0.5 block text-[13px] text-ink-muted">
                      {t('reassure.cancelText')}
                    </span>
                  </span>
                </li>
              ) : null}
              <li className="flex gap-3">
                <MessageCircle className="h-5 w-5 shrink-0 text-success" aria-hidden />
                <span>
                  <span className="block text-[15px] font-bold text-ink">{t('reassure.help')}</span>
                  <span className="mt-0.5 block text-[13px] text-ink-muted">
                    {t('reassure.helpText')}{' '}
                    <a
                      href={whatsappHref(settings)}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="font-semibold underline"
                    >
                      +{whatsappNumber}
                    </a>
                  </span>
                </span>
              </li>
            </ul>
          </aside>
        </div>

        <div
          data-testid="cart-bar"
          className="sticky z-30 -mx-5 mt-6 flex items-center justify-between gap-3 border-t border-line bg-surface px-4 py-3 shadow-[0_-8px_24px_-12px_rgba(16,42,44,0.25)] sm:-mx-10 sm:px-10 lg:hidden [[data-scroll-locked]_&]:hidden"
          style={{ bottom: 'var(--banner-h, 0px)' }}
        >
          <p className="min-w-0 leading-none">
            <span className="block text-xl font-extrabold text-ink">
              {formatMoney(cart.totals.totalMinor, 'AED', locale)}
            </span>
            <span className="mt-1.5 block text-xs text-ink-muted">
              {hasDeadline ? t('bar.includesCancel') : t('bar.includes')}
            </span>
          </p>
          <Button asChild variant="primary" className="h-12 shrink-0 px-5">
            <Link href="/checkout">{t('bar.checkout')}</Link>
          </Button>
        </div>
      </div>
    </>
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
      <fieldset className="space-y-3 rounded-3xl border border-sand-300 bg-surface p-5">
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
      <fieldset className="space-y-3 rounded-3xl border border-sand-300 bg-surface p-5">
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
          className="mt-2 text-sm text-gold"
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
