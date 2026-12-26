'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, useState, type FormEvent } from 'react';
import { authFetch } from '@/lib/session';
import { useAccount } from './account-shell';
import { Button } from './ui/button';
import { Field, TextInput } from './ui/field';

/** Profile and settings: name and phone (PATCH /v1/me) and deleting the account after a confirm step. */
export function ProfilePanel() {
  const t = useTranslations('profilePanel');
  const locale = useLocale();
  const uid = useId();
  const { profile, reload } = useAccount();
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'name' | 'failed'>('idle');
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // The team must keep an owner, so the only one cannot leave.
  const [isLastOwner, setLastOwner] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'saving') return;
    if (name.trim().length < 2) return setStatus('name');
    setStatus('saving');
    try {
      const response = await authFetch('/v1/me', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
      });
      setStatus(response.ok ? 'saved' : 'failed');
      if (response.ok) reload();
    } catch {
      setStatus('failed');
    }
  }

  async function deleteAccount() {
    if (deleting) return;
    setDeleting(true);
    setLastOwner(false);
    const response = await authFetch('/v1/me', { method: 'DELETE' }).catch(() => null);
    if (response?.ok) window.location.href = `/${locale}`;
    else {
      const body: { code?: string } = (await response?.json().catch(() => null)) ?? {};
      setDeleting(false);
      if (body.code === 'LAST_OWNER') setLastOwner(true);
      else setStatus('failed');
    }
  }

  return (
    <section aria-labelledby="profile-title" className="space-y-8">
      <h1
        id="profile-title"
        className="text-[28px] font-extrabold leading-tight text-ink lg:text-[40px]"
      >
        {t('title')}
      </h1>
      <form
        onSubmit={save}
        noValidate
        className="max-w-xl space-y-5 rounded-3xl bg-surface p-5 shadow-card ring-1 ring-line lg:p-6"
      >
        <Field
          id={`${uid}-name`}
          label={t('name')}
          error={status === 'name' ? t('nameError') : null}
        >
          {(p) => (
            <TextInput
              {...p}
              value={name}
              onChange={(e) => setName(e.currentTarget.value)}
              autoComplete="name"
            />
          )}
        </Field>
        <Field id={`${uid}-email`} label={t('email')} hint={t('emailHint')}>
          {(p) => <TextInput {...p} value={profile.email} readOnly dir="ltr" />}
        </Field>
        <Field id={`${uid}-phone`} label={t('phone')}>
          {(p) => (
            <TextInput
              {...p}
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.currentTarget.value)}
              autoComplete="tel"
            />
          )}
        </Field>
        {status === 'saved' ? (
          <p role="status" className="text-sm font-medium text-success">
            {t('saved')}
          </p>
        ) : null}
        {status === 'failed' ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {t('failed')}
          </p>
        ) : null}
        <Button type="submit" disabled={status === 'saving'} className="h-12">
          {t('save')}
        </Button>
      </form>

      <div className="max-w-xl rounded-3xl bg-surface p-5 ring-1 ring-line lg:p-6">
        <h2 className="text-base font-extrabold text-ink">{t('deleteTitle')}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{t('deleteText')}</p>
        {confirming ? (
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Button
              variant="dark"
              className="h-12"
              disabled={deleting}
              onClick={() => void deleteAccount()}
            >
              {t('deleteConfirm')}
            </Button>
            <Button
              variant="ghost"
              className="h-12 bg-stone text-ink hover:bg-line"
              onClick={() => setConfirming(false)}
            >
              {t('keep')}
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-danger underline underline-offset-4"
          >
            {t('delete')}
          </button>
        )}
        {isLastOwner ? (
          <p role="alert" className="mt-3 text-sm font-medium text-danger">
            {t('lastOwner')}
          </p>
        ) : null}
      </div>
    </section>
  );
}
