'use client';

import { Trash2, UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, type FormEvent } from 'react';
import { useAccount } from './account-shell';
import { Button } from './ui/button';
import { Field, TextInput } from './ui/field';

/**
 * Saved travellers: list, add and delete through the existing endpoints. They are not used at
 * checkout yet (Q29), so the text does not promise that.
 */
export function SavedTravellers() {
  const t = useTranslations('savedTravellers');
  const uid = useId();
  const { profile, reload } = useAccount();
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [problem, setProblem] = useState<'name' | 'failed' | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!first.trim() || !last.trim()) return setProblem('name');
    setProblem(null);
    setBusy(true);
    try {
      const response = await fetch('/v1/me/travellers', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ firstName: first.trim(), lastName: last.trim() }),
      });
      if (!response.ok) return setProblem('failed');
      setFirst('');
      setLast('');
      reload();
    } catch {
      setProblem('failed');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    const response = await fetch(`/v1/me/travellers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
    }).catch(() => null);
    if (response?.ok) reload();
    else setProblem('failed');
  }

  return (
    <section aria-labelledby="travellers-title">
      <h1
        id="travellers-title"
        className="text-[28px] font-extrabold leading-tight text-ink lg:text-[40px]"
      >
        {t('title')}
      </h1>
      <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-ink-muted">{t('lead')}</p>
      {profile.savedTravellers.length === 0 ? (
        <p className="mt-6 text-[15px] text-ink-muted">{t('empty')}</p>
      ) : (
        <ul className="mt-6 divide-y divide-line rounded-3xl bg-surface px-5 shadow-card ring-1 ring-line">
          {profile.savedTravellers.map((traveller) => (
            <li key={traveller.id} className="flex items-center justify-between gap-3 py-3">
              <span className="text-[15px] font-semibold text-ink">
                {traveller.firstName} {traveller.lastName}
              </span>
              <button
                type="button"
                onClick={() => void remove(traveller.id)}
                aria-label={t('remove', { name: `${traveller.firstName} ${traveller.lastName}` })}
                className="grid h-11 w-11 place-items-center rounded-xl text-ink-muted hover:bg-stone hover:text-danger"
              >
                <Trash2 className="h-5 w-5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={add}
        noValidate
        className="mt-6 rounded-3xl bg-surface p-5 shadow-card ring-1 ring-line"
      >
        <h2 className="text-base font-extrabold text-ink">{t('addTitle')}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field
            id={`${uid}-first`}
            label={t('first')}
            error={problem === 'name' && !first.trim() ? t('required') : null}
          >
            {(p) => (
              <TextInput
                {...p}
                value={first}
                onChange={(e) => setFirst(e.currentTarget.value)}
                autoComplete="off"
              />
            )}
          </Field>
          <Field
            id={`${uid}-last`}
            label={t('last')}
            error={problem === 'name' && first.trim() && !last.trim() ? t('required') : null}
          >
            {(p) => (
              <TextInput
                {...p}
                value={last}
                onChange={(e) => setLast(e.currentTarget.value)}
                autoComplete="off"
              />
            )}
          </Field>
        </div>
        {problem === 'failed' ? (
          <p role="alert" className="mt-3 text-sm font-medium text-danger">
            {t('failed')}
          </p>
        ) : null}
        <Button type="submit" disabled={busy} className="mt-5 h-12 gap-2">
          <UserPlus className="h-4 w-4" aria-hidden />
          {t('add')}
        </Button>
      </form>
    </section>
  );
}
