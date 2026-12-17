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
import { Button } from './ui/button';
import { CheckboxField, Field, TextArea, TextInput } from './ui/field';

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

export function TradeForm() {
  const t = useTranslations('trade');
  const forms = useTranslations('forms');
  const [sent, setSent] = useState(false);
  return (
    <form
      className="mt-6 space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const response = await fetch('/v1/partners/apply', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            companyName: form.get('company'),
            licenceNo: form.get('licence'),
            email: form.get('email'),
            phone: form.get('phone'),
            message: form.get('message'),
          }),
        });
        setSent(response.ok);
      }}
    >
      <input
        name="company"
        required
        placeholder={t('company')}
        className="h-11 w-full rounded-2xl border border-sand-300 px-3"
      />
      <input
        name="licence"
        required
        placeholder={t('licence')}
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
        required
        placeholder={forms('phone')}
        className="h-11 w-full rounded-2xl border border-sand-300 px-3"
      />
      <textarea
        name="message"
        required
        minLength={10}
        className="min-h-32 w-full rounded-2xl border border-sand-300 px-3 py-2"
      />
      <Button type="submit">{sent ? t('sent') : t('apply')}</Button>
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
      <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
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
