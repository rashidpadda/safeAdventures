'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from './ui/button';

export function NewsletterForm() {
  const t = useTranslations('forms');
  const locale = useLocale();
  const [done, setDone] = useState(false);
  return (
    <form
      className="flex flex-col gap-3 sm:flex-row"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const response = await fetch('/v1/newsletter', {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: data.get('email'), locale }),
        });
        setDone(response.ok);
      }}
    >
      <label className="sr-only" htmlFor="newsletter-email">
        {t('email')}
      </label>
      <input
        id="newsletter-email"
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder={t('email')}
        className="h-12 bg-surface flex-1 rounded-full border border-sand-300 px-4"
      />
      <Button type="submit">{done ? t('subscribed') : t('subscribe')}</Button>
    </form>
  );
}
