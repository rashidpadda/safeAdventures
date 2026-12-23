'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  buildContactMessage,
  MESSAGE_MAX,
  TOPICS,
  validateContact,
  type ContactErrorCode,
  type ContactField,
  type Topic,
} from '@/lib/contact-message';
import { cn } from '@/lib/cn';
import {
  BUSINESS_TYPES,
  buildTradeMessage,
  GUEST_BANDS,
  validateTrade,
  type GuestBand,
  type TradeErrorCode,
  type TradeField,
  type TradeValues,
} from '@/lib/trade-message';
import { Link } from '@/i18n/routing';
import { TradeFormSuccess } from './trade-form-success';
import { Button } from './ui/button';
import { CheckboxField, Field, Select, TextArea, TextInput } from './ui/field';

export function MessageForm({
  kind,
  submitKey,
}: {
  kind: 'contact' | 'events';
  submitKey: 'send' | 'sendBrief';
}) {
  const contact = useTranslations('contact');
  const events = useTranslations('events');
  const forms = useTranslations('forms');
  const [sent, setSent] = useState(false);
  return (
    <form
      className="mt-6 space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const response = await fetch('/v1/contact', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            kind,
            name: form.get('name'),
            email: form.get('email'),
            phone: form.get('phone') || undefined,
            message: form.get('message'),
          }),
        });
        setSent(response.ok);
      }}
    >
      <input
        name="name"
        required
        placeholder={forms('name')}
        className="h-11 w-full rounded-2xl border border-sand-300 px-3"
      />
      <input
        name="email"
        type="email"
        required
        placeholder={forms('email')}
        className="h-11 w-full rounded-2xl border border-sand-300 px-3"
      />
      <input
        name="phone"
        placeholder={contact('phone')}
        className="h-11 w-full rounded-2xl border border-sand-300 px-3"
      />
      <textarea
        name="message"
        required
        minLength={10}
        className="min-h-32 w-full rounded-2xl border border-sand-300 px-3 py-2"
      />
      <Button type="submit">
        {sent
          ? contact('sent')
          : kind === 'events'
            ? events(submitKey === 'sendBrief' ? 'send' : 'send')
            : contact('send')}
      </Button>
    </form>
  );
}

/**
 * Trade application. The API takes companyName, licenceNo, email, phone and message; the other
 * fields (business type, city and country, DTCM or IATA number, contact name, monthly guests) are
 * folded into the message by `buildTradeMessage`. The licence number stays required.
 */
export function TradeForm({ replyNote }: { replyNote?: string }) {
  const t = useTranslations('tradeForm');
  const uid = useId();
  const [values, setValues] = useState<TradeValues>({
    businessType: '',
    company: '',
    cityCountry: '',
    licence: '',
    dtcmIata: '',
    contactName: '',
    email: '',
    phone: '',
    guestsBand: '',
    notes: '',
    agreed: false,
  });
  const [errors, setErrors] = useState<Partial<Record<TradeField, TradeErrorCode>>>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const set = <K extends keyof TradeValues>(key: K, value: TradeValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));
  const errorText = (field: TradeField) => {
    const code = errors[field];
    if (!code) return null;
    return t(`errors.${field}.${code}` as 'errors.company.required');
  };

  if (status === 'sent') return <TradeFormSuccess />;

  return (
    <form
      noValidate
      className="mt-6 space-y-5 rounded-3xl bg-surface p-5 shadow-card ring-1 ring-line sm:p-7"
      onSubmit={async (event) => {
        event.preventDefault();
        if (status === 'sending') return;
        const found = validateTrade(values);
        setErrors(Object.fromEntries(found.map((e) => [e.field, e.code])));
        if (found.length > 0) {
          const first = found[0].field;
          const target = event.currentTarget.querySelector<HTMLElement>(`[data-field="${first}"]`);
          target?.focus();
          return;
        }
        setStatus('sending');
        try {
          const response = await fetch('/v1/partners/apply', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              companyName: values.company.trim(),
              licenceNo: values.licence.trim(),
              email: values.email.trim(),
              phone: values.phone.trim(),
              message: buildTradeMessage(values),
            }),
          });
          setStatus(response.ok ? 'sent' : 'failed');
        } catch {
          setStatus('failed');
        }
      }}
    >
      <fieldset>
        <legend className="mb-2 block text-[13px] font-semibold leading-none text-ink">
          {t('businessType')}
        </legend>
        <div
          role="radiogroup"
          aria-label={t('businessType')}
          className="grid gap-2.5 sm:grid-cols-2"
        >
          {BUSINESS_TYPES.map((type, i) => (
            <label
              key={type}
              className={cn(
                'flex min-h-12 cursor-pointer items-center rounded-2xl px-4 text-[15px] font-bold ring-1 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink',
                values.businessType === type
                  ? 'bg-peach text-ink ring-2 ring-terracotta'
                  : 'bg-surface text-ink ring-line-strong hover:bg-ivory',
              )}
            >
              <input
                type="radio"
                name={`${uid}-type`}
                value={type}
                data-field={i === 0 ? 'businessType' : undefined}
                checked={values.businessType === type}
                onChange={() => set('businessType', type)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  'me-3 grid h-5 w-5 shrink-0 place-items-center rounded-full ring-2',
                  values.businessType === type ? 'ring-terracotta' : 'ring-line-strong',
                )}
              >
                {values.businessType === type ? (
                  <span className="h-2.5 w-2.5 rounded-full bg-terracotta" />
                ) : null}
              </span>
              {t(`types.${type}`)}
            </label>
          ))}
        </div>
        {errorText('businessType') ? (
          <p role="alert" className="mt-2 text-[13px] font-medium text-danger">
            {errorText('businessType')}
          </p>
        ) : null}
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={`${uid}-company`} label={t('company')} error={errorText('company')}>
          {(p) => (
            <TextInput
              {...p}
              data-field="company"
              name="company"
              autoComplete="organization"
              value={values.company}
              onChange={(e) => set('company', e.currentTarget.value)}
            />
          )}
        </Field>
        <Field id={`${uid}-city`} label={t('cityCountry')} error={errorText('cityCountry')}>
          {(p) => (
            <TextInput
              {...p}
              data-field="cityCountry"
              name="cityCountry"
              value={values.cityCountry}
              onChange={(e) => set('cityCountry', e.currentTarget.value)}
            />
          )}
        </Field>
        <Field id={`${uid}-licence`} label={t('licence')} error={errorText('licence')}>
          {(p) => (
            <TextInput
              {...p}
              data-field="licence"
              name="licence"
              dir="ltr"
              value={values.licence}
              onChange={(e) => set('licence', e.currentTarget.value)}
            />
          )}
        </Field>
        <Field id={`${uid}-dtcm`} label={t('dtcmIata')} hint={t('dtcmHint')}>
          {(p) => (
            <TextInput
              {...p}
              name="dtcmIata"
              dir="ltr"
              value={values.dtcmIata}
              onChange={(e) => set('dtcmIata', e.currentTarget.value)}
            />
          )}
        </Field>
        <Field id={`${uid}-name`} label={t('contactName')} error={errorText('contactName')}>
          {(p) => (
            <TextInput
              {...p}
              data-field="contactName"
              name="contactName"
              autoComplete="name"
              value={values.contactName}
              onChange={(e) => set('contactName', e.currentTarget.value)}
            />
          )}
        </Field>
        <Field id={`${uid}-email`} label={t('email')} error={errorText('email')}>
          {(p) => (
            <TextInput
              {...p}
              data-field="email"
              name="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              value={values.email}
              onChange={(e) => set('email', e.currentTarget.value)}
            />
          )}
        </Field>
        <Field id={`${uid}-phone`} label={t('phone')} error={errorText('phone')}>
          {(p) => (
            <TextInput
              {...p}
              data-field="phone"
              name="phone"
              type="tel"
              dir="ltr"
              autoComplete="tel"
              value={values.phone}
              onChange={(e) => set('phone', e.currentTarget.value)}
            />
          )}
        </Field>
        <Field id={`${uid}-guests`} label={t('guests')}>
          {(p) => (
            <Select
              {...p}
              name="guests"
              value={values.guestsBand}
              onChange={(e) => set('guestsBand', e.currentTarget.value as GuestBand | '')}
            >
              <option value="">{t('guestsChoose')}</option>
              {GUEST_BANDS.map((band) => (
                <option key={band} value={band}>
                  {t(`bands.${band}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <Field id={`${uid}-notes`} label={t('notes')}>
        {(p) => (
          <TextArea
            {...p}
            name="notes"
            rows={4}
            value={values.notes}
            onChange={(e) => set('notes', e.currentTarget.value)}
          />
        )}
      </Field>

      <CheckboxField
        id={`${uid}-agree`}
        data-field="agreed"
        name="agreed"
        checked={values.agreed}
        onChange={(e) => set('agreed', e.currentTarget.checked)}
        error={errorText('agreed')}
        label={
          <span>
            {t.rich('agree', {
              privacy: (chunks) => (
                <Link
                  href="/legal/privacy"
                  className="inline-block py-3.5 font-bold text-terracotta-deep underline underline-offset-4"
                >
                  {chunks}
                </Link>
              ),
            })}
          </span>
        }
      />

      {status === 'failed' ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {t('failed')}
        </p>
      ) : null}

      <div>
        <Button
          type="submit"
          disabled={status === 'sending'}
          className="h-12 w-full sm:w-auto sm:min-w-56"
        >
          {status === 'sending' ? t('sending') : t('send')}
        </Button>
        {replyNote ? (
          <p data-placeholder className="mt-3 text-[13px] text-ink-muted">
            {replyNote}
          </p>
        ) : null}
      </div>
    </form>
  );
}

type Status = 'idle' | 'sending' | 'sent' | 'failed';

/**
 * The contact page form: topic pills, details, optional safari date, WhatsApp-reply tick. The
 * topic, date and WhatsApp choice travel as labelled lines inside `message` (the API has no such
 * fields); the phone goes in its own field. A hidden "website" field catches bots.
 */
export function ContactForm() {
  const t = useTranslations('contact.form');
  const uid = useId();
  const [topic, setTopic] = useState<Topic>('booking');
  const [errors, setErrors] = useState<Partial<Record<ContactField, ContactErrorCode>>>({});
  const [status, setStatus] = useState<Status>('idle');
  const [length, setLength] = useState(0);

  const errorText = (field: ContactField) => {
    const code = errors[field];
    if (!code) return null;
    if (code === 'long') return t('errors.long', { max: MESSAGE_MAX });
    return t(`errors.${field}.${code}` as 'errors.name.required');
  };

  if (status === 'sent') {
    return (
      <div role="status" className="rounded-3xl bg-surface p-6 shadow-card ring-1 ring-line">
        <p className="text-lg font-extrabold text-ink">{t('sentTitle')}</p>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink-muted">{t('sentText')}</p>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="space-y-5 rounded-3xl bg-surface p-5 shadow-card ring-1 ring-line sm:p-7"
      onSubmit={async (event) => {
        event.preventDefault();
        if (status === 'sending') return;
        const data = new FormData(event.currentTarget);
        const values = {
          topic,
          name: String(data.get('name') ?? ''),
          email: String(data.get('email') ?? ''),
          phone: String(data.get('phone') ?? ''),
          safariDate: String(data.get('safariDate') ?? ''),
          message: String(data.get('message') ?? ''),
          replyOnWhatsApp: data.get('whatsapp') === 'on',
        };
        const found = validateContact(values);
        setErrors(Object.fromEntries(found.map((e) => [e.field, e.code])));
        if (found.length > 0) {
          const first = found[0].field;
          event.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
          return;
        }
        // A filled honeypot is a bot: act as if it worked, send nothing.
        if (String(data.get('website') ?? '') !== '') {
          setStatus('sent');
          return;
        }
        setStatus('sending');
        try {
          const response = await fetch('/v1/contact', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              kind: 'contact',
              name: values.name.trim(),
              email: values.email.trim(),
              phone: values.phone.trim() || undefined,
              message: buildContactMessage(values),
            }),
          });
          setStatus(response.ok ? 'sent' : 'failed');
        } catch {
          setStatus('failed');
        }
      }}
    >
      <fieldset>
        <legend className="mb-2 block text-[13px] font-semibold leading-none text-ink">
          {t('topic')}
        </legend>
        <div role="radiogroup" aria-label={t('topic')} className="flex flex-wrap gap-2">
          {TOPICS.map((value) => (
            <label
              key={value}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center rounded-full px-4 text-sm font-bold ring-1 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink',
                topic === value
                  ? 'bg-ink text-surface ring-ink'
                  : 'bg-surface text-ink ring-line-strong hover:bg-ivory',
              )}
            >
              <input
                type="radio"
                name={`${uid}-topic`}
                value={value}
                checked={topic === value}
                onChange={() => setTopic(value)}
                className="sr-only"
              />
              {t(`topics.${value}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={`${uid}-name`} label={t('name')} error={errorText('name')}>
          {(p) => <TextInput {...p} name="name" autoComplete="name" />}
        </Field>
        <Field id={`${uid}-email`} label={t('email')} error={errorText('email')}>
          {(p) => <TextInput {...p} name="email" type="email" autoComplete="email" dir="ltr" />}
        </Field>
        <Field id={`${uid}-phone`} label={t('phone')} hint={t('optional')}>
          {(p) => <TextInput {...p} name="phone" type="tel" autoComplete="tel" dir="ltr" />}
        </Field>
        <Field id={`${uid}-date`} label={t('date')} hint={t('optional')}>
          {(p) => <TextInput {...p} name="safariDate" type="date" />}
        </Field>
      </div>

      <Field id={`${uid}-message`} label={t('message')} error={errorText('message')}>
        {(p) => (
          <TextArea
            {...p}
            name="message"
            rows={5}
            maxLength={MESSAGE_MAX + 200}
            placeholder={t('messagePlaceholder')}
            onChange={(e) => setLength(e.currentTarget.value.length)}
          />
        )}
      </Field>
      <p className="-mt-3 text-end text-xs text-ink-muted" aria-hidden>
        {length}/{MESSAGE_MAX}
      </p>

      <CheckboxField id={`${uid}-wa`} name="whatsapp" label={t('replyWhatsApp')} />

      {/* Honeypot: hidden from people and assistive tech. */}
      <div aria-hidden className="hidden">
        <label>
          {t('honeypot')}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {status === 'failed' ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {t('failed')}
        </p>
      ) : null}

      <Button type="submit" disabled={status === 'sending'} className="h-12 w-full sm:w-auto">
        {status === 'sending' ? t('sending') : t('send')}
      </Button>
    </form>
  );
}
