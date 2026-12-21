'use client';

import { useTranslations } from 'next-intl';
import { FormEvent, useState } from 'react';
import { Link, useRouter } from '@/i18n/routing';
import { Button } from './ui/button';

export function AuthForm({ mode }: { mode: 'login' | 'register' | 'forgot' | 'reset' }) {
  const t = useTranslations('auth');
  const forms = useTranslations('forms');
  const router = useRouter();
  const [message, setMessage] = useState('');
  const token =
    typeof window === 'undefined'
      ? ''
      : (new URLSearchParams(window.location.search).get('token') ?? '');

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const path =
      mode === 'login'
        ? '/v1/auth/login'
        : mode === 'register'
          ? '/v1/auth/register'
          : mode === 'forgot'
            ? '/v1/auth/forgot'
            : '/v1/auth/reset';
    const body =
      mode === 'reset'
        ? { token: form.get('token') || token, password: form.get('password') }
        : mode === 'forgot'
          ? { email: form.get('email') }
          : mode === 'register'
            ? { name: form.get('name'), email: form.get('email'), password: form.get('password') }
            : { email: form.get('email'), password: form.get('password') };
    const response = await fetch(path, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      setMessage(mode === 'register' ? t('weak') : t('invalid'));
      return;
    }
    if (mode === 'login' || mode === 'register') {
      const wish = JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]') as string[];
      if (wish.length) {
        await fetch('/v1/me/wishlist', {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ slugs: wish }),
        });
      }
      router.push('/account');
      return;
    }
    setMessage(t('sent'));
  }

  const title =
    mode === 'login'
      ? t('loginTitle')
      : mode === 'register'
        ? t('registerTitle')
        : mode === 'forgot'
          ? t('forgotTitle')
          : t('resetTitle');
  return (
    <form className="mx-auto max-w-md space-y-3 px-4 py-16" onSubmit={onSubmit}>
      <h1 className="font-display text-5xl">{title}</h1>
      {mode === 'register' ? (
        <input
          name="name"
          required
          placeholder={forms('name')}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
      ) : null}
      {mode !== 'reset' ? (
        <input
          name="email"
          type="email"
          required
          placeholder={forms('email')}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
      ) : (
        <input
          name="token"
          defaultValue={token}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
      )}
      {mode !== 'forgot' ? (
        <input
          name="password"
          type="password"
          required
          placeholder={t('password')}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
      ) : null}
      {message ? <p className="text-sm text-ink-muted">{message}</p> : null}
      <Button type="submit" className="w-full">
        {mode === 'login'
          ? t('submitLogin')
          : mode === 'register'
            ? t('submitRegister')
            : mode === 'forgot'
              ? t('submitForgot')
              : t('submitReset')}
      </Button>
      <p className="text-sm">
        <Link href="/forgot">{t('forgot')}</Link>
      </p>
    </form>
  );
}
