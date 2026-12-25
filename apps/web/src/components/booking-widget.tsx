'use client';

import {
  convertFromAedMinor,
  formatMoney,
  inventoryUnits,
  type CurrencyCode,
} from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ensureSession } from '@/lib/session';
import type { Detail } from '@/lib/catalog';
import { text } from '@/lib/locale';
import { MessageCircle } from 'lucide-react';
import { cancellationLabel } from '@/lib/cancellation-label';
import { cn } from '@/lib/cn';
import { AddedToCartSheet, type AddedSummary } from './added-to-cart-sheet';
import { useBookingSheet } from './booking-sheet';
import { addToCartError, resolveSlot, slotProblem } from '@/lib/booking-slot';
import { fitPax, paxBounds } from '@/lib/pax-limits';
import { PaxStepper } from './pax-stepper';
import { Price } from './price';
import { useSiteSettings, whatsappHref } from './site-settings';
import { Button } from './ui/button';

interface AvailabilityDay {
  date: string;
  slots: { time: string; remaining: number; bookable: boolean; reason?: string }[];
}

export function BookingWidget({
  product,
  currency,
  layout = 'card',
}: {
  product: Detail;
  currency: CurrencyCode;
  /** `sheet`: inside the phone booking sheet (day chips, scrolling body, pinned total and button). */
  layout?: 'card' | 'sheet';
}) {
  const t = useTranslations('booking');
  const locale = useLocale();
  const uid = useId();
  const sheet = useBookingSheet();
  const inSheet = layout === 'sheet';
  const [added, setAdded] = useState<AddedSummary | null>(null);
  // Next four days for the phone sheet; computed after mount so server and browser markup match.
  const [chipDays, setChipDays] = useState<string[]>([]);
  const [variantId, setVariantId] = useState(product.variants[0]?.id ?? '');
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');
  const [pax, setPax] = useState(() => {
    const first = product.variants[0];
    const start = { adult: 1, child: 0, infant: 0 };
    return first ? fitPax(first, start) : start;
  });
  const [addons, setAddons] = useState<{ id: string; qty: number }[]>([]);
  const [days, setDays] = useState<AvailabilityDay[]>([]);
  const [quote, setQuote] = useState<{ totalMinor: number; errors: string[]; ok: boolean } | null>(
    null,
  );
  const [reason, setReason] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Set when Add to cart is pressed without a usable time.
  const [slotError, setSlotError] = useState<'none' | 'pick' | null>(null);
  const firstSlot = useRef<HTMLInputElement | null>(null);
  const chauffeur = product.type === 'chauffeur';
  const variant = product.variants.find((item) => item.id === variantId) ?? product.variants[0];

  useEffect(() => {
    if (!inSheet) return;
    const today = new Date();
    setChipDays(
      [0, 1, 2, 3].map((offset) => {
        const day = new Date(
          Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() + offset),
        );
        return day.toISOString().slice(0, 10);
      }),
    );
    void loadDays(variantId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inSheet]);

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

  // Times the visitor can choose now: the open ones for the picked date, else the option's own.
  const slotTimes = date ? openSlots.map((item) => item.time) : (variant?.slots ?? []);
  const slotKey = slotTimes.join(',');
  useEffect(() => {
    // One offered time is chosen for the visitor; a time that is no longer offered is dropped.
    const next = resolveSlot(slotTimes, slot);
    if (next === slot) return;
    setSlot(next);
    setSlotError(null);
    if (next) void price({ variantId, date, slot: next, pax, addons });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotKey, slot]);

  if (!product.bookable || !variant) {
    return (
      <aside className="rounded-3xl bg-surface p-6 shadow-card ring-1 ring-line">
        <p className="text-ink">{t('offline')}</p>
        <Button asChild className="mt-4" variant="primary">
          <a href={whatsapp}>{t('ask')}</a>
        </Button>
      </aside>
    );
  }

  // One message key for whatever went wrong; "sold out" only when the API said so.
  const errorKey =
    reason || quote?.errors?.length
      ? addToCartError({ availability: { reason }, errors: quote?.errors })
      : null;
  /** Picking a date resets the time and loads availability once. */
  function pickDate(next: string) {
    setDate(next);
    setSlot('');
    if (days.length === 0) void loadDays(variantId);
  }

  const free = cancellationLabel(product.cancellation).free;
  const field =
    'mt-1.5 h-12 w-full rounded-xl bg-surface px-3.5 text-[15px] text-ink shadow-[0_0_0_1.5px_var(--line-strong)]';
  const step = 'text-xs font-bold uppercase tracking-[0.08em] text-ink-muted rtl:tracking-normal';
  const types = chauffeur ? (['adult'] as const) : (['adult', 'child', 'infant'] as const);
  const typeLabel = { adult: 'adults', child: 'children', infant: 'infants' } as const;
  const bounds = paxBounds(variant, pax);
  const ageHint = (key: 'adult' | 'child' | 'infant') => {
    const rule = variant.ageRules[key];
    if (key === 'adult') return t('agesUp', { min: rule.min });
    return t(key === 'infant' ? 'infantFree' : 'ageAdult', { min: rule.min, max: rule.max });
  };

  const totalBlock = (
    <div aria-live="polite">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[15px] font-bold text-ink">{t('total')}</p>
          <p className="mt-0.5 text-xs text-ink-muted">{t('vat')}</p>
        </div>
        <p className="text-[28px] font-extrabold leading-none tracking-[-0.02em] text-ink">
          {quote?.ok ? (
            formatMoney(quote.totalMinor, 'AED', locale, { trimWhole: true })
          ) : (
            <Price amountMinor={variant.fromPriceMinor} currency={currency} locale={locale} trim />
          )}
        </p>
      </div>
      <p className="mt-2 text-xs text-ink-muted">{t('charged')}</p>
      {currency !== 'AED' && quote?.ok ? (
        <p className="text-xs text-ink-muted">
          {t('about', {
            amount: formatMoney(convertFromAedMinor(quote.totalMinor, currency), currency, locale, {
              trimWhole: true,
            }),
          })}
        </p>
      ) : null}
      {errorKey ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {t(`errors.${errorKey}` as 'errors.SOLD_OUT')}
        </p>
      ) : null}
    </div>
  );

  // Phone sheet: the next few days as chips, plus a calendar for any other day.
  const dateStep = inSheet ? (
    <div>
      <p className={step}>{t('step2')}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {chipDays.map((iso) => {
          const on = date === iso;
          const parts = new Intl.DateTimeFormat(locale, {
            weekday: 'short',
            day: 'numeric',
            timeZone: 'UTC',
          }).format(new Date(`${iso}T00:00:00Z`));
          return (
            <button
              key={iso}
              type="button"
              aria-pressed={on}
              onClick={() => pickDate(iso)}
              className={cn(
                'inline-flex min-h-12 min-w-[72px] items-center justify-center rounded-xl px-3 text-sm font-bold transition-colors',
                on
                  ? 'bg-ink text-white'
                  : 'bg-surface text-ink shadow-[0_0_0_1.5px_var(--line-strong)]',
              )}
            >
              {parts}
            </button>
          );
        })}
        <label
          className={cn(
            'relative inline-flex min-h-12 min-w-[72px] items-center justify-center rounded-xl border border-dashed border-line-strong px-3 text-sm font-bold text-ink',
            date && !chipDays.includes(date) && 'border-solid bg-ink text-white',
          )}
        >
          {date && !chipDays.includes(date) ? date : t('moreDates')}
          <input
            id={`${uid}-date`}
            type="date"
            required
            aria-label={t('date')}
            value={date}
            onChange={(event) => pickDate(event.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  ) : (
    <div>
      <label className={step} htmlFor={`${uid}-date`}>
        {t('step2')}
      </label>
      <input
        id={`${uid}-date`}
        type="date"
        required
        aria-label={t('date')}
        className={field}
        value={date}
        onChange={(event) => pickDate(event.target.value)}
      />
    </div>
  );

  const submit = (
    <Button
      className={cn('w-full', inSheet ? 'h-14 flex-1' : 'mt-4 hidden h-14 lg:inline-flex')}
      variant="primary"
      type="submit"
      disabled={pending}
    >
      {t('addToCart')}
    </Button>
  );

  return (
    <>
      <form
        id={inSheet ? undefined : 'booking-form'}
        className={
          inSheet
            ? 'flex min-h-0 flex-1 flex-col'
            : 'rounded-3xl bg-surface p-6 shadow-card ring-1 ring-line'
        }
        onSubmit={async (event) => {
          event.preventDefault();
          const problem = slotProblem(slotTimes, slot);
          if (problem) {
            // No request: ask for a time (or say there is none) and move focus to the choice.
            setSlotError(problem);
            firstSlot.current?.focus();
            return;
          }
          setPending(true);
          await ensureSession();
          const response = await fetch('/v1/cart/items', {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ productId: product.id, variantId, date, slot, pax, addons }),
          });
          setPending(false);
          if (response.ok) {
            // Stay on the page: tell the header to refresh its count and show the added sheet.
            window.dispatchEvent(new Event('sa-cart'));
            const when = new Intl.DateTimeFormat(locale, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              timeZone: 'UTC',
            }).format(new Date(`${date}T00:00:00Z`));
            const guests = [
              pax.adult ? t('paxAdults', { count: pax.adult }) : '',
              pax.child ? t('paxChildren', { count: pax.child }) : '',
              pax.infant ? t('paxInfants', { count: pax.infant }) : '',
            ].filter(Boolean);
            setAdded({
              title: text(product.title, locale),
              image: product.imageKey,
              option: `${text(variant.name, locale)} · ${slot}`,
              dateText: when,
              paxText: guests.join(', '),
              totalMinor: quote?.ok ? quote.totalMinor : variant.fromPriceMinor,
              browseHref: `/${product.categorySlug}`,
            });
          } else {
            const data = await response.json().catch(() => ({}));
            setReason(addToCartError(data));
          }
        }}
      >
        <h2 className="sr-only">{chauffeur ? t('titleCar') : t('title')}</h2>
        <div
          className={inSheet ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5' : ''}
        >
          {inSheet ? null : (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="leading-tight">
                <span className="block text-[13px] font-medium text-ink-muted">{t('from')}</span>
                <span className="mt-1.5 block text-[28px] font-extrabold tracking-[-0.02em] text-ink">
                  <Price
                    amountMinor={product.fromPriceMinor}
                    currency={currency}
                    locale={locale}
                    trim
                  />
                </span>
                <span className="mt-1 block text-xs text-ink-muted">
                  {t('perGuest')} · {t('vat')}
                </span>
              </p>
              {free ? (
                <span className="inline-flex h-7 items-center rounded-lg bg-success/10 px-2.5 text-xs font-bold text-success">
                  {t('freeCancellation')}
                </span>
              ) : null}
            </div>
          )}

          <fieldset className={inSheet ? 'mt-2' : 'mt-6'}>
            <legend className={step}>{chauffeur ? t('package') : t('step1')}</legend>
            <div className="mt-2.5 grid gap-2.5">
              {product.variants.map((item) => {
                const on = item.id === variantId;
                return (
                  <label
                    key={item.id}
                    className={cn(
                      'flex min-h-[60px] cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-3 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink',
                      on
                        ? 'bg-peach shadow-[0_0_0_2px_var(--terracotta)]'
                        : 'bg-surface shadow-[0_0_0_1.5px_var(--line-strong)] hover:bg-stone',
                    )}
                  >
                    <input
                      type="radio"
                      name={`${uid}-variant`}
                      className="sr-only"
                      value={item.id}
                      checked={on}
                      onChange={() => {
                        setVariantId(item.id);
                        setPax((current) => fitPax(item, current));
                        setDate('');
                        setSlot('');
                        setQuote(null);
                        void loadDays(item.id);
                      }}
                    />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-bold leading-tight text-ink">
                        {text(item.name, locale)}
                      </span>
                      <span className="mt-1 block text-[13px] leading-tight text-ink-muted">
                        {item.kind === 'shared' ? t('perGuest') : t('perVehicle')}
                      </span>
                    </span>
                    <span className="shrink-0 text-[15px] font-extrabold text-ink">
                      <Price
                        amountMinor={item.fromPriceMinor}
                        currency={currency}
                        locale={locale}
                        trim
                      />
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-6">
            {dateStep}
            <fieldset className="mt-3">
              <legend className="text-[13px] font-semibold text-ink-muted">
                {chauffeur ? t('pickupTime') : t('slot')}
              </legend>
              <div
                role="radiogroup"
                aria-label={chauffeur ? t('pickupTime') : t('slot')}
                aria-invalid={slotError ? true : undefined}
                aria-describedby={slotError ? `${uid}-slot-error` : undefined}
                className="mt-2 flex flex-wrap gap-2"
              >
                {slotTimes.map((time, index) => (
                  <label key={time} className="cursor-pointer">
                    <input
                      ref={index === 0 ? firstSlot : undefined}
                      className="peer sr-only"
                      type="radio"
                      name={`${uid}-slot`}
                      value={time}
                      checked={slot === time}
                      onChange={() => {
                        setSlot(time);
                        setSlotError(null);
                        void price({ variantId, date, slot: time, pax, addons });
                      }}
                    />
                    <span className="inline-flex min-h-11 items-center rounded-full bg-surface px-4 text-sm font-semibold text-ink shadow-[0_0_0_1.5px_var(--line-strong)] peer-checked:bg-ink peer-checked:text-white peer-checked:shadow-none peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
                      {time}
                    </span>
                  </label>
                ))}
                {date && openSlots.length === 0 ? (
                  <p className="text-sm text-ink-muted">{t('noSlots')}</p>
                ) : null}
              </div>
              {slotError ? (
                <p
                  id={`${uid}-slot-error`}
                  role="alert"
                  className="mt-2 text-sm font-medium text-danger"
                >
                  {slotError === 'pick' ? t('pickTime') : t('noSlots')}
                </p>
              ) : null}
            </fieldset>
          </div>

          <fieldset className="mt-6">
            <legend className={step}>{chauffeur ? t('passengers') : t('step3')}</legend>
            <div className="mt-1 divide-y divide-line">
              {types.map((key) => (
                <PaxStepper
                  key={key}
                  label={chauffeur ? t('passengers') : t(typeLabel[key])}
                  hint={chauffeur ? undefined : ageHint(key)}
                  value={pax[key]}
                  min={bounds[key].min}
                  max={bounds[key].max}
                  decrementLabel={t('fewer', { type: t(typeLabel[key]) })}
                  incrementLabel={t('more', { type: t(typeLabel[key]) })}
                  onChange={(value) => {
                    const next = { ...pax, [key]: value };
                    setPax(next);
                    if (date && slot) void price({ variantId, date, slot, pax: next, addons });
                  }}
                />
              ))}
            </div>
          </fieldset>

          {product.addons.length > 0 ? (
            <fieldset className="mt-5 rounded-xl border border-dashed border-line-strong p-3.5">
              <legend className="px-1 text-xs font-bold uppercase tracking-[0.08em] text-ink-muted rtl:tracking-normal">
                {t('addons')}
              </legend>
              {product.addons.map((addon) => (
                <label
                  key={addon.id}
                  className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <input
                      type="checkbox"
                      className="h-5 w-5 shrink-0 accent-terracotta"
                      onChange={(event) => {
                        const next = event.target.checked
                          ? [...addons, { id: addon.id, qty: 1 }]
                          : addons.filter((item) => item.id !== addon.id);
                        setAddons(next);
                        if (date && slot) void price({ variantId, date, slot, pax, addons: next });
                      }}
                    />
                    <span className="font-semibold text-ink">{text(addon.name, locale)}</span>
                  </span>
                  <span className="shrink-0 text-ink-muted">
                    <Price
                      amountMinor={addon.priceMinor}
                      currency={currency}
                      locale={locale}
                      trim
                    />
                  </span>
                </label>
              ))}
            </fieldset>
          ) : null}

          {inSheet ? null : (
            <>
              <div className="mt-6 border-t border-line pt-5">{totalBlock}</div>
              <p className="mt-3 text-xs text-ink-muted">
                {chauffeur ? t('holdNoteCar') : t('holdNote')}
              </p>
            </>
          )}
        </div>

        {inSheet ? (
          <div className="shrink-0 border-t border-line bg-surface px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            {totalBlock}
            <div className="mt-3 flex items-center gap-3">
              {submit}
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('ask')}
                className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-whatsapp text-whatsapp-ink"
              >
                <MessageCircle className="h-6 w-6" aria-hidden />
              </a>
            </div>
          </div>
        ) : (
          <>
            {submit}
            <Button asChild className="mt-3 hidden h-12 w-full lg:inline-flex" variant="outline">
              <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
                {t('ask')}
              </a>
            </Button>
            <p className="mt-3 hidden text-center text-xs text-ink-muted lg:block">
              {t('secure')}
              {product.confirmationType === 'instant' ? ` · ${t('instant')}` : ''}
            </p>
          </>
        )}
      </form>
      <AddedToCartSheet
        summary={added}
        onClose={() => {
          setAdded(null);
          sheet?.close();
        }}
      />
    </>
  );
}
