'use client';

import { formatMoney, type CancellationPolicy, type Localized } from '@safeadventures/shared';
import { ArrowLeft, ChevronDown, Lock, MessageCircle, ShieldCheck } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useRouter } from '@/i18n/routing';
import { ensureSession } from '@/lib/session';
import { cancelUntil } from '@/lib/cancel-until';
import { listText, text } from '@/lib/locale';
import {
  validateCheckout,
  type CheckoutValues,
  type FieldError,
  type FieldKey,
} from '@/lib/checkout-schema';
import { CartEmpty } from './cart-empty';
import { CartLine, type CartLineItem } from './cart-line';
import { CartUpsells, type UpsellOffer } from './cart-upsells';
import { CheckoutPayBar } from './checkout-pay-bar';
import { PaymentSection, type PaymentProvider } from './checkout-payment';
import {
  ContactSection,
  PickupSection,
  TravellersSection,
  type ExtraGuest,
  type FieldErrors,
} from './checkout-sections';
import { CheckoutSteps } from './checkout-steps';
import { HoldTimer } from './hold-timer';
import { OrderSummary, type PromoRefusal } from './order-summary';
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
  /** The saved code would leave too little for a card, so it takes nothing off. */
  isPromoBelowMinimum?: boolean;
  totals: { subtotalMinor: number; discountMinor: number; taxMinor: number; totalMinor: number };
}

/** What the cart needs from each booked product: its cancellation policy and add-ons. */
interface ProductInfo {
  policy?: CancellationPolicy;
  addons: { id: string; name: Localized; priceMinor: number; perPax: boolean }[];
}

/** Upsells stay off until the owner approves them (Q27). */
const UPSELLS_ON = process.env.NEXT_PUBLIC_CART_UPSELLS === 'true';

/** Why applying a code failed: too little left for a card, or a code that is no good. */
async function promoRefusalOf(response: Response): Promise<PromoRefusal> {
  const body = (await response.json().catch(() => ({}))) as { message?: string };
  return body.message === 'PROMO_BELOW_MINIMUM' ? 'belowMinimum' : 'invalid';
}

export function CartView() {
  const t = useTranslations('cart');
  const locale = useLocale();
  const [cart, setCart] = useState<CartPayload | null>(null);
  const [info, setInfo] = useState<Record<string, ProductInfo>>({});
  const [promoRefusal, setPromoRefusal] = useState<PromoRefusal | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // `failed` is set when the cart could not be read; the first load shows a loading state.
  const [failed, setFailed] = useState(false);

  async function reload() {
    try {
      await ensureSession();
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
          <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink lg:text-[40px]">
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

  async function removeItem(id: string) {
    setBusy(id);
    await ensureSession();
    await fetch(`/v1/cart/items/${id}`, { method: 'DELETE', credentials: 'include' });
    await reload();
    window.dispatchEvent(new Event('sa-cart'));
    setBusy(null);
  }

  async function applyPromo(code: string) {
    setBusy('promo');
    await ensureSession();
    const response = await fetch('/v1/cart/promo', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    setPromoRefusal(response.ok ? null : await promoRefusalOf(response));
    await reload();
    setBusy(null);
  }

  async function removePromo() {
    setBusy('promo');
    await ensureSession();
    await fetch('/v1/cart/promo', { method: 'DELETE', credentials: 'include' });
    setPromoRefusal(null);
    await reload();
    setBusy(null);
  }

  async function addOffer(offer: UpsellOffer) {
    const item = cart?.items.find((row) => row.id === offer.itemId);
    if (!item) return;
    setBusy(`${offer.itemId}:${offer.addonId}`);
    await ensureSession();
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
      promoRefusal={promoRefusal}
      isPromoBelowMinimum={cart.isPromoBelowMinimum}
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
              <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink lg:text-[40px]">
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
            <Reassurance hasDeadline={hasDeadline} />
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

/** Secure payment, free cancellation (only when a trip has a deadline) and WhatsApp help. */
function Reassurance({ hasDeadline }: { hasDeadline: boolean }) {
  const t = useTranslations('cart');
  const settings = useSiteSettings();
  // Shown the way the footer writes it when it is the same number as the phone line.
  const { phone, whatsapp } = settings.contact;
  const supportNumber = phone.replace(/\D/g, '') === whatsapp ? phone : `+${whatsapp}`;
  return (
    <ul className="grid gap-4 px-1 lg:rounded-2xl lg:bg-surface lg:p-[22px] lg:shadow-card lg:ring-1 lg:ring-line">
      <li className="flex gap-3">
        <Lock className="h-5 w-5 shrink-0 text-success" aria-hidden />
        <span>
          <span className="block text-[15px] font-bold text-ink">{t('reassure.secure')}</span>
          <span className="mt-0.5 block text-[13px] text-ink-muted">
            {t('reassure.secureText')}
          </span>
        </span>
      </li>
      {hasDeadline ? (
        <li className="flex gap-3">
          <ShieldCheck className="h-5 w-5 shrink-0 text-success" aria-hidden />
          <span>
            <span className="block text-[15px] font-bold text-ink">{t('reassure.cancel')}</span>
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
              className="inline-flex min-h-11 items-center font-semibold underline"
            >
              {supportNumber}
            </a>
          </span>
        </span>
      </li>
    </ul>
  );
}

const FIELD_IDS: Record<FieldKey, string> = {
  name: 'checkout-name',
  email: 'checkout-email',
  phone: 'checkout-phone',
  leadFirst: 'checkout-lead-first',
  leadLast: 'checkout-lead-last',
  pickup: 'checkout-pickup',
  requests: 'checkout-requests',
  terms: 'checkout-terms',
};

type CheckoutProblem = 'failed' | 'released' | 'paused' | 'promoUnavailable' | 'belowMinimum';

/** What to tell the guest when the booking could not start. */
function checkoutProblem(code: string | undefined, status: number | undefined): CheckoutProblem {
  if (code === 'BOOKINGS_PAUSED') return 'paused';
  if (code === 'PROMO_UNAVAILABLE') return 'promoUnavailable';
  if (code === 'PROMO_BELOW_MINIMUM') return 'belowMinimum';
  return status === 409 ? 'released' : 'failed';
}

export function CheckoutForm() {
  const t = useTranslations('checkout');
  const line = useTranslations('cart.line');
  const locale = useLocale();
  const settings = useSiteSettings();
  const router = useRouter();
  const [cart, setCart] = useState<CartPayload | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [values, setValues] = useState<CheckoutValues>({
    name: '',
    email: '',
    dial: '971',
    national: '',
    leadFirst: '',
    leadLast: '',
    pickup: '',
    requests: '',
    terms: false,
    others: [],
  });
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [error, setError] = useState<CheckoutProblem | ''>('');
  // Unknown until /v1/checkout/options answers; an unreachable answer keeps the old default.
  const [provider, setProvider] = useState<PaymentProvider | null>(null);
  const [busy, setBusy] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void fetch('/v1/checkout/options')
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { provider?: PaymentProvider } | null) => {
        setProvider(data?.provider ?? 'pay_on_arrival');
      })
      .catch(() => setProvider('pay_on_arrival'));
    void ensureSession()
      .then(() => fetch('/v1/cart', { credentials: 'include' }))
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json();
      })
      .then((data: CartPayload) => setCart(data))
      .catch(() => setLoadFailed(true));
  }, []);

  // One name row per guest after the lead traveller, from the trip with the most seats.
  const extraGuests: ExtraGuest[] = useMemo(() => {
    const items = cart?.items ?? [];
    const biggest = items.reduce<CartItem | null>(
      (best, item) =>
        !best || item.pax.adult + item.pax.child > best.pax.adult + best.pax.child ? item : best,
      null,
    );
    if (!biggest) return [];
    return [
      ...Array.from({ length: Math.max(0, biggest.pax.adult - 1) }, () => ({
        type: 'adult' as const,
      })),
      ...Array.from({ length: biggest.pax.child }, () => ({ type: 'child' as const })),
    ];
  }, [cart]);
  const guestCount = extraGuests.length;
  useEffect(() => {
    setValues((current) =>
      current.others.length === guestCount
        ? current
        : {
            ...current,
            others: Array.from(
              { length: guestCount },
              (_, i) => current.others[i] ?? { first: '', last: '' },
            ),
          },
    );
  }, [guestCount]);

  // Phones have a sticky pay bar here: the floating WhatsApp button steps aside.
  useEffect(() => {
    document.body.setAttribute('data-book-bar', '');
    return () => document.body.removeAttribute('data-book-bar');
  }, []);

  if (!cart) {
    return (
      <>
        <CheckoutSteps current={2} />
        <div className="mx-auto max-w-[1320px] px-5 py-10 sm:px-10 lg:py-16">
          <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink lg:text-[40px]">
            {t('title')}
          </h1>
          {loadFailed ? (
            <div
              role="alert"
              className="mt-6 max-w-[560px] rounded-2xl bg-surface p-6 shadow-card ring-1 ring-line"
            >
              <p className="text-[15px] text-ink">{t('failed')}</p>
              <Button asChild variant="primary" className="mt-4">
                <Link href="/cart">{t('backToCart')}</Link>
              </Button>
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
        <CheckoutSteps current={2} />
        <div className="mx-auto max-w-[1320px] px-5 py-10 sm:px-10 lg:py-16">
          <h1 className="sr-only">{t('title')}</h1>
          <CartEmpty browseHref="/desert-safaris" />
        </div>
      </>
    );
  }

  const money = (minor: number) => formatMoney(minor, 'AED', locale);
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
  const guests = (item: CartItem) =>
    listText(
      [
        item.pax.adult ? line('adults', { count: item.pax.adult }) : '',
        item.pax.child ? line('children', { count: item.pax.child }) : '',
        item.pax.infant ? line('infants', { count: item.pax.infant }) : '',
      ].filter(Boolean),
      locale,
    );
  const trips = cart.items.map((item) => ({
    id: item.id,
    title: text(item.title ?? undefined, locale),
    when: `${day(item.date)} · ${clock(item.slot)}`,
  }));
  // A trip with no price is left out of the totals, so it is not listed beside them at zero.
  const summaryTrips = cart.items
    .filter((item) => item.quote.ok)
    .map((item) => ({
      id: item.id,
      title: text(item.title ?? undefined, locale),
      image: item.imageKey,
      meta: `${day(item.date)} · ${guests(item)}`,
      totalMinor: item.quote.subtotalMinor,
    }));
  const fieldMessages: FieldErrors = Object.fromEntries(
    errors.map((e) => [e.field, t(`errors.${e.code}`)]),
  );
  // A total of nothing needs no card, whatever the site normally takes.
  const method: PaymentProvider | null = cart.totals.totalMinor === 0 ? 'free' : provider;
  const label = method === 'stripe' ? t('pay') : t('reserve');
  const total = money(cart.totals.totalMinor);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateCheckout(values);
    setErrors(result.errors);
    setError('');
    if (!result.payload) {
      // Focus the first invalid field (errors are in page order).
      const first = result.errors[0];
      if (first)
        window.setTimeout(() => document.getElementById(FIELD_IDS[first.field])?.focus(), 0);
      return;
    }
    setBusy(true);
    await ensureSession();
    const response = await fetch('/v1/checkout/start', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...result.payload, locale }),
    }).catch(() => null);
    const data = response ? await response.json().catch(() => ({})) : {};
    if (!response?.ok) {
      setBusy(false);
      setError(checkoutProblem(data.code, response?.status));
      return;
    }
    const email = encodeURIComponent(result.payload.contact.email);
    if (data.payment?.provider === 'stripe' && data.payment.checkoutUrl) {
      window.location.assign(data.payment.checkoutUrl);
      return;
    }
    if (['pay_on_arrival', 'free'].includes(data.payment?.provider) && data.reference) {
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
    setError('failed');
  }

  const summary = (
    <OrderSummary
      totals={cart.totals}
      promoCode={cart.promoCode}
      trips={summaryTrips}
      editHref="/cart"
    />
  );
  const hasDeadline = false;

  return (
    <>
      <CheckoutSteps current={2} />
      <form
        noValidate
        onSubmit={onSubmit}
        className="mx-auto max-w-[1320px] px-5 pb-0 pt-8 sm:px-10 lg:pb-24 lg:pt-10"
      >
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-10">
          <div className="min-w-0">
            <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink lg:text-[40px]">
              {t('title')}
            </h1>
            <p className="mt-2 text-[15px] text-ink-muted">
              <span className="lg:hidden">{t('subtitleShort')}</span>
              <span className="hidden lg:inline">{t('subtitle')}</span>
            </p>
            <div className="mt-5">
              <HoldTimer />
            </div>

            <div className="mt-5 lg:hidden">
              <button
                type="button"
                aria-expanded={summaryOpen}
                aria-controls="checkout-summary"
                onClick={() => setSummaryOpen((open) => !open)}
                className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl bg-surface px-4 text-[15px] font-bold text-ink shadow-card ring-1 ring-line"
              >
                <span className="inline-flex items-center gap-2">
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${summaryOpen ? 'rotate-180' : ''}`}
                    aria-hidden
                  />
                  {summaryOpen ? t('hideSummary') : t('showSummary')}
                </span>
                <span>{total}</span>
              </button>
              <div id="checkout-summary" ref={summaryRef} hidden={!summaryOpen} className="mt-3">
                {summary}
              </div>
            </div>

            {errors.length > 0 ? (
              <div
                role="alert"
                className="mt-5 rounded-2xl bg-danger/10 p-4 text-sm text-ink ring-1 ring-danger/30"
              >
                <p className="font-bold text-danger">
                  {t('errorsTitle', { count: errors.length })}
                </p>
                <ul className="mt-2 grid gap-1">
                  {errors.map((e) => (
                    <li key={e.field}>
                      <a
                        href={`#${FIELD_IDS[e.field]}`}
                        onClick={(event) => {
                          event.preventDefault();
                          document.getElementById(FIELD_IDS[e.field])?.focus();
                        }}
                        className="inline-flex min-h-11 items-center underline"
                      >
                        {t(`errorFields.${e.field}`)}: {t(`errors.${e.code}`)}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mt-5 grid gap-4">
              <ContactSection
                values={values}
                errors={fieldMessages}
                onChange={(patch) => setValues((current) => ({ ...current, ...patch }))}
              />
              <TravellersSection
                values={values}
                errors={fieldMessages}
                extraGuests={extraGuests}
                onChange={(patch) => setValues((current) => ({ ...current, ...patch }))}
              />
              <PickupSection
                values={values}
                errors={fieldMessages}
                trips={trips}
                onChange={(patch) => setValues((current) => ({ ...current, ...patch }))}
              />
              {method ? (
                <PaymentSection
                  provider={method}
                  terms={values.terms}
                  termsError={fieldMessages.terms}
                  onTermsChange={(terms) => setValues((current) => ({ ...current, terms }))}
                />
              ) : null}
            </div>

            {error ? (
              <p role="alert" className="mt-4 text-sm font-medium text-danger">
                {error === 'paused'
                  ? text(settings.business.bookingPause.message, locale) || t('paused')
                  : t(error)}{' '}
                <Link href="/cart" className="font-bold underline">
                  {t('backToCart')}
                </Link>
              </p>
            ) : null}

            <div className="mt-6 hidden lg:block">
              <Button
                type="submit"
                variant="primary"
                disabled={busy}
                className="h-[58px] w-full text-base"
              >
                <Lock className="h-[18px] w-[18px]" aria-hidden />
                {busy ? t('working') : `${label} · ${total}`}
              </Button>
              {method === 'stripe' ? (
                <p className="mt-3 text-center text-[13px] text-ink-muted">{t('stripeNote')}</p>
              ) : null}
            </div>
          </div>

          <aside className="mt-6 grid grid-cols-1 gap-4 lg:sticky lg:top-[calc(var(--header-h)+16px)] lg:mt-0">
            <div className="hidden lg:block">{summary}</div>
            <Reassurance hasDeadline={hasDeadline} />
          </aside>
        </div>

        <CheckoutPayBar total={total} tripCount={cart.items.length} busy={busy} />
      </form>
    </>
  );
}
