'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from './ui/button';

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
