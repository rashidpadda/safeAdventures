'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { CheckoutValues, FieldKey } from '@/lib/checkout-schema';
import { Field, TextArea, TextInput } from './ui/field';
import { PhoneField } from './ui/phone-field';

/** Error messages by field, already translated. */
export type FieldErrors = Partial<Record<FieldKey, string>>;

interface SectionProps {
  values: CheckoutValues;
  onChange: (patch: Partial<CheckoutValues>) => void;
  errors: FieldErrors;
}

/** Numbered card of the checkout (dark number, title, grey subline). */
export function SectionCard({
  number,
  title,
  subtitle,
  children,
}: {
  number: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`checkout-section-${number}`}
      className="rounded-3xl bg-surface p-5 shadow-card ring-1 ring-line sm:p-7"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full bg-ink text-sm font-bold text-white"
        >
          {number}
        </span>
        <div className="min-w-0">
          <h2
            id={`checkout-section-${number}`}
            className="text-[19px] font-extrabold leading-tight text-ink"
          >
            {title}
          </h2>
          {subtitle ? <p className="mt-1 text-[13px] text-ink-muted">{subtitle}</p> : null}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** 1: who we send the voucher to. */
export function ContactSection({ values, onChange, errors }: SectionProps) {
  const t = useTranslations('checkout.fields');
  const s = useTranslations('checkout.sections');
  return (
    <SectionCard number={1} title={s('contactTitle')} subtitle={s('contactSub')}>
      <div className="grid gap-[18px] sm:grid-cols-2">
        <Field id="checkout-name" label={t('name')} error={errors.name}>
          {(control) => (
            <TextInput
              {...control}
              name="name"
              autoComplete="name"
              value={values.name}
              onChange={(event) => onChange({ name: event.target.value })}
            />
          )}
        </Field>
        <Field id="checkout-email" label={t('email')} hint={t('emailHint')} error={errors.email}>
          {(control) => (
            <TextInput
              {...control}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={values.email}
              onChange={(event) => onChange({ email: event.target.value })}
            />
          )}
        </Field>
        <PhoneField
          id="checkout-phone"
          label={t('phone')}
          countryLabel={t('country')}
          error={errors.phone}
          dial={values.dial}
          national={values.national}
          onDialChange={(dial) => onChange({ dial })}
          onNationalChange={(national) => onChange({ national })}
        />
      </div>
    </SectionCard>
  );
}

/** One guest after the lead traveller, from the cart's guest counts. */
export interface ExtraGuest {
  type: 'adult' | 'child';
}

/** 2: lead traveller (defaults from the contact name) and one name row per extra guest. */
export function TravellersSection({
  values,
  onChange,
  errors,
  extraGuests,
}: SectionProps & { extraGuests: readonly ExtraGuest[] }) {
  const t = useTranslations('checkout.fields');
  const s = useTranslations('checkout.sections');
  const initials = (first: string, last: string, fallback: number) =>
    `${first.trim().charAt(0)}${last.trim().charAt(0)}`.toUpperCase() || String(fallback);
  function setRow(index: number, patch: Partial<{ first: string; last: string }>) {
    onChange({
      others: values.others.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    });
  }
  return (
    <SectionCard number={2} title={s('travelTitle')} subtitle={s('travelSub')}>
      <div className="grid gap-[18px] sm:grid-cols-2">
        <Field id="checkout-lead-first" label={t('first')} error={errors.leadFirst}>
          {(control) => (
            <TextInput
              {...control}
              name="leadFirst"
              autoComplete="given-name"
              value={values.leadFirst}
              onChange={(event) => onChange({ leadFirst: event.target.value })}
            />
          )}
        </Field>
        <Field id="checkout-lead-last" label={t('last')} error={errors.leadLast}>
          {(control) => (
            <TextInput
              {...control}
              name="leadLast"
              autoComplete="family-name"
              value={values.leadLast}
              onChange={(event) => onChange({ leadLast: event.target.value })}
            />
          )}
        </Field>
      </div>
      {extraGuests.length > 0 ? (
        <ul className="mt-[18px] grid gap-2.5">
          {extraGuests.map((guest, index) => {
            const row = values.others[index] ?? { first: '', last: '' };
            const type = guest.type === 'adult' ? t('guestAdult') : t('guestChild');
            return (
              <li key={index} className="rounded-2xl bg-stone p-3.5">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-surface text-xs font-bold text-ink"
                  >
                    {initials(row.first, row.last, index + 2)}
                  </span>
                  <p className="text-sm font-bold text-ink">
                    {t('guestNumber', { number: index + 2 })}
                    <span className="block text-[13px] font-medium text-ink-muted">{type}</span>
                  </p>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <TextInput
                    aria-label={`${t('first')} (${t('guestNumber', { number: index + 2 })})`}
                    placeholder={t('first')}
                    autoComplete="off"
                    value={row.first}
                    onChange={(event) => setRow(index, { first: event.target.value })}
                  />
                  <TextInput
                    aria-label={`${t('last')} (${t('guestNumber', { number: index + 2 })})`}
                    placeholder={t('last')}
                    autoComplete="off"
                    value={row.last}
                    onChange={(event) => setRow(index, { last: event.target.value })}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </SectionCard>
  );
}

/** A trip in the read-only pickup list. */
export interface PickupTrip {
  id: string;
  title: string;
  /** Date and time, already formatted. */
  when: string;
}

/** 3: where to collect the guests, the trips this applies to, and special requests. */
export function PickupSection({
  values,
  onChange,
  errors,
  trips,
}: SectionProps & { trips: readonly PickupTrip[] }) {
  const t = useTranslations('checkout.fields');
  const s = useTranslations('checkout.sections');
  return (
    <SectionCard number={3} title={s('pickupTitle')} subtitle={s('pickupSub')}>
      <Field id="checkout-pickup" label={t('pickup')} hint={t('pickupHint')} error={errors.pickup}>
        {(control) => (
          <TextInput
            {...control}
            name="pickup"
            autoComplete="street-address"
            value={values.pickup}
            onChange={(event) => onChange({ pickup: event.target.value })}
          />
        )}
      </Field>
      {trips.length > 0 ? (
        <ul aria-label={t('trips')} className="mt-4 grid gap-2">
          {trips.map((trip) => (
            <li
              key={trip.id}
              className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 rounded-xl bg-stone px-3.5 py-3 text-sm text-ink"
            >
              <span className="font-medium">{trip.title}</span>
              <span className="whitespace-nowrap font-semibold text-ink-muted">{trip.when}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <Field
        id="checkout-requests"
        label={t('requests')}
        error={errors.requests}
        className="mt-[18px]"
      >
        {(control) => (
          <TextArea
            {...control}
            name="requests"
            value={values.requests}
            onChange={(event) => onChange({ requests: event.target.value })}
          />
        )}
      </Field>
    </SectionCard>
  );
}
