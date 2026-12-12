'use client';

import {
  convertFromAedMinor,
  formatMoney,
  inventoryUnits,
  type CurrencyCode,
} from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useRouter } from '@/i18n/routing';
import type { Detail } from '@/lib/catalog';
import { text } from '@/lib/locale';
import { Price } from './price';
import { useSiteSettings, whatsappHref } from './site-settings';
import { Button } from './ui/button';

interface AvailabilityDay {
  date: string;
  slots: { time: string; remaining: number; bookable: boolean; reason?: string }[];
}

export function BookingWidget({ product, currency }: { product: Detail; currency: CurrencyCode }) {
  const t = useTranslations('booking');
  const locale = useLocale();
  const router = useRouter();
  const [variantId, setVariantId] = useState(product.variants[0]?.id ?? '');
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');
  const [pax, setPax] = useState({ adult: 1, child: 0, infant: 0 });
  const [addons, setAddons] = useState<{ id: string; qty: number }[]>([]);
  const [days, setDays] = useState<AvailabilityDay[]>([]);
  const [quote, setQuote] = useState<{ totalMinor: number; errors: string[]; ok: boolean } | null>(
    null,
  );
  const [reason, setReason] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const chauffeur = product.type === 'chauffeur';
  const variant = product.variants.find((item) => item.id === variantId) ?? product.variants[0];

  const whatsapp = whatsappHref(
    useSiteSettings(),
    `${text(product.title, locale)} ${typeof window === 'undefined' ? '' : window.location.href}`,
  );

  async function loadDays(nextVariant: string) {
    const response = await fetch(`/v1/catalog/products/${product.id}/availability?pax=1`);
    if (!response.ok) return;
    const data = await response.json();
    const match = (data.variants as { variantId: string; days: AvailabilityDay[] }[]).find(
      (item) => item.variantId === nextVariant,
    );
    setDays(match?.days ?? []);
  }

  async function price(next: {
    variantId: string;
    date: string;
    slot: string;
    pax: typeof pax;
    addons: typeof addons;
  }) {
    if (!next.date || !next.slot) return;
    const response = await fetch('/v1/pricing/quote', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ productId: product.id, ...next }),
    });
    const data = await response.json();
    setQuote(data.quote ?? null);
    setReason(
      data.availability?.reason ?? (data.quote?.ok ? null : (data.quote?.errors?.[0] ?? null)),
    );
  }

  const needed = variant ? inventoryUnits(variant.kind as 'shared' | 'private' | 'vip', pax) : 1;
  const openSlots = useMemo(
    () =>
      days
        .find((day) => day.date === date)
        ?.slots.filter((item) => item.bookable && item.remaining >= needed) ?? [],
    [days, date, needed],
  );

  if (!product.bookable || !variant) {
    return (
      <aside className="rounded-3xl border border-sand-300 bg-surface p-5 shadow-card">
        <p className="text-ink">{t('offline')}</p>
        <Button asChild className="mt-4" variant="primary">
          <a href={whatsapp}>{t('ask')}</a>
        </Button>
      </aside>
    );
  }

  const errorKey =
    reason && ['BLOCKED', 'CUTOFF', 'SOLD_OUT', 'INSUFFICIENT'].includes(reason)
      ? reason
      : quote?.errors?.[0];

  return (
    <form
      id="booking-form"
      className="rounded-3xl border border-sand-300 bg-surface p-5 shadow-card"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        const response = await fetch('/v1/cart/items', {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ productId: product.id, variantId, date, slot, pax, addons }),
        });
        setPending(false);
        if (response.ok) router.push('/cart');
        else {
          const data = await response.json().catch(() => ({}));
          setReason(data.availability?.reason ?? data.errors?.[0] ?? 'SOLD_OUT');
        }
      }}
    >
      <h2 className="font-display text-3xl">{chauffeur ? t('titleCar') : t('title')}</h2>
      <label className="mt-4 block text-sm font-semibold" htmlFor="variant">
        {chauffeur ? t('package') : t('variant')}
      </label>
      <select
        id="variant"
        className="mt-1 h-11 w-full rounded-2xl border border-sand-300 px-3"
        value={variantId}
        onChange={(event) => {
          setVariantId(event.target.value);
          setDate('');
          setSlot('');
          void loadDays(event.target.value);
        }}
        onFocus={() => {
          if (days.length === 0) void loadDays(variantId);
        }}
      >
        {product.variants.map((item) => (
          <option key={item.id} value={item.id}>
            {text(item.name, locale)}
          </option>
        ))}
      </select>
      {chauffeur ? null : (
        <p className="mt-1 text-sm text-ink-muted">
          {t('ageAdult', { min: variant.ageRules.adult.min, max: variant.ageRules.adult.max })}
        </p>
      )}
      <label className="mt-4 block text-sm font-semibold" htmlFor="date">
        {t('date')}
      </label>
      <input
        id="date"
        type="date"
        required
        className="mt-1 h-11 w-full rounded-2xl border border-sand-300 px-3"
        value={date}
        onChange={(event) => {
          setDate(event.target.value);
          setSlot('');
          if (days.length === 0) void loadDays(variantId);
        }}
      />
      <fieldset className="mt-4">
        <legend className="text-sm font-semibold">{chauffeur ? t('pickupTime') : t('slot')}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(date
            ? openSlots
            : variant.slots.map((time) => ({ time, bookable: true, remaining: 1 }))
          ).map((item) => (
            <label key={item.time} className="cursor-pointer">
              <input
                className="peer sr-only"
                type="radio"
                name="slot"
                value={item.time}
                checked={slot === item.time}
                onChange={() => {
                  setSlot(item.time);
                  void price({ variantId, date, slot: item.time, pax, addons });
                }}
              />
              <span className="inline-flex rounded-full border border-sand-300 px-3 py-2 text-sm peer-checked:border-gold peer-checked:bg-brand-50 peer-checked:font-semibold">
                {item.time}
              </span>
            </label>
          ))}
          {date && openSlots.length === 0 ? (
            <p className="text-sm text-ink-muted">{t('noSlots')}</p>
          ) : null}
        </div>
      </fieldset>
      <div className={`mt-4 grid gap-2 ${chauffeur ? 'grid-cols-1' : 'grid-cols-3'}`}>
        {(chauffeur ? (['adult'] as const) : (['adult', 'child', 'infant'] as const)).map((key) => (
          <label key={key} className="text-sm font-semibold">
            {chauffeur
              ? t('passengers')
              : t(key === 'adult' ? 'adults' : key === 'child' ? 'children' : 'infants')}
            <input
              type="number"
              min={0}
              className="mt-1 h-11 w-full rounded-2xl border border-sand-300 px-3 font-normal"
              value={pax[key]}
              onChange={(event) => {
                const next = { ...pax, [key]: Number(event.target.value) };
                setPax(next);
                if (date && slot) void price({ variantId, date, slot, pax: next, addons });
              }}
            />
          </label>
        ))}
      </div>
      {product.addons.length > 0 ? (
        <fieldset className="mt-4">
          <legend className="text-sm font-semibold">{t('addons')}</legend>
          {product.addons.map((addon) => (
            <label key={addon.id} className="mt-2 flex items-center justify-between gap-3 text-sm">
              <span>{text(addon.name, locale)}</span>
              <span className="text-ink-muted">
                <Price amountMinor={addon.priceMinor} currency={currency} locale={locale} />
              </span>
              <input
                type="checkbox"
                onChange={(event) => {
                  const next = event.target.checked
                    ? [...addons, { id: addon.id, qty: 1 }]
                    : addons.filter((item) => item.id !== addon.id);
                  setAddons(next);
                  if (date && slot) void price({ variantId, date, slot, pax, addons: next });
                }}
              />
            </label>
          ))}
        </fieldset>
      ) : null}
      <div className="mt-5 rounded-2xl bg-sand-100 p-4" aria-live="polite">
        <p className="text-sm text-ink-muted">{t('total')}</p>
        <p className="text-2xl font-semibold">
          {quote?.ok ? (
            formatMoney(quote.totalMinor, 'AED', locale)
          ) : (
            <Price amountMinor={variant.fromPriceMinor} currency={currency} locale={locale} />
          )}
        </p>
        <p className="text-sm text-ink-muted">{t('charged')}</p>
        {currency !== 'AED' && quote?.ok ? (
          <p className="text-sm text-ink-muted">
            {t('about', {
              amount: formatMoney(
                convertFromAedMinor(quote.totalMinor, currency),
                currency,
                locale,
              ),
            })}
          </p>
        ) : null}
        {errorKey ? (
          <p className="mt-2 text-sm text-danger">{t(`errors.${errorKey}` as 'errors.SOLD_OUT')}</p>
        ) : null}
      </div>
      <p className="mt-3 text-sm text-ink-muted">{chauffeur ? t('holdNoteCar') : t('holdNote')}</p>
      <Button
        className="mt-4 hidden w-full md:inline-flex"
        variant="cta"
        type="submit"
        disabled={pending}
      >
        {t('add')}
      </Button>
    </form>
  );
}
