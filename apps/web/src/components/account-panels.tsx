'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRouter } from '@/i18n/routing';
import { Search } from 'lucide-react';
import { Button } from './ui/button';
import { Field, TextInput } from './ui/field';

type LookupProblem = 'email' | 'reference' | 'missing' | 'network' | null;

/** Find a booking by reference and email. Looks the order up first so a wrong pair stays on the page. */
export function FindBookingForm() {
  const t = useTranslations('findBooking.form');
  const router = useRouter();
  const [reference, setReference] = useState('');
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState<LookupProblem>(null);
  const [busy, setBusy] = useState(false);
  const fieldError = (field: 'email' | 'reference') =>
    problem === field
      ? t(`errors.${field}`)
      : problem === 'missing'
        ? field === 'reference'
          ? t('errors.missing')
          : null
        : null;
  return (
    <form
      noValidate
      className="rounded-3xl bg-surface p-5 shadow-card ring-1 ring-line sm:p-7"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const ref = reference.trim().toUpperCase();
        const mail = email.trim();
        if (!ref) return setProblem('reference');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) return setProblem('email');
        setProblem(null);
        setBusy(true);
        try {
          const response = await fetch(
            `/v1/orders/lookup?email=${encodeURIComponent(mail)}&reference=${encodeURIComponent(ref)}`,
          );
          if (!response.ok) {
            setProblem(response.status >= 500 ? 'network' : 'missing');
            return;
          }
          router.push(`/orders/${ref}?email=${encodeURIComponent(mail)}`);
        } catch {
          setProblem('network');
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="space-y-5">
        <Field
          id="find-reference"
          label={t('reference')}
          hint={t('referenceHint')}
          error={fieldError('reference')}
        >
          {(p) => (
            <TextInput
              {...p}
              name="reference"
              value={reference}
              onChange={(e) => setReference(e.currentTarget.value.toUpperCase())}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              dir="ltr"
              placeholder="SA-"
            />
          )}
        </Field>
        <Field id="find-email" label={t('email')} hint={t('emailHint')} error={fieldError('email')}>
          {(p) => (
            <TextInput
              {...p}
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.currentTarget.value)}
              autoComplete="email"
              dir="ltr"
            />
          )}
        </Field>
        {problem === 'network' ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {t('errors.network')}
          </p>
        ) : null}
        <Button type="submit" disabled={busy} className="h-12 w-full gap-2">
          <Search className="h-4 w-4" aria-hidden />
          {busy ? t('searching') : t('submit')}
        </Button>
      </div>
    </form>
  );
}
