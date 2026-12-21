'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { AccountTrips } from './account-trips';
import { AccountShell, useAccount, type AccountTab } from './account-shell';
import { Button } from './ui/button';

const TABS: AccountTab[] = ['bookings', 'travellers', 'profile'];

function Profile() {
  const t = useTranslations('account');
  const auth = useTranslations('auth');
  const locale = useLocale();
  const { profile } = useAccount();
  return (
    <div className="space-y-8">
      <form
        className="space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          await fetch('/v1/me', {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name: form.get('name'), phone: form.get('phone') }),
          });
        }}
      >
        <h1 className="text-[32px] font-extrabold leading-tight text-ink">{t('profile')}</h1>
        <input
          name="name"
          defaultValue={profile.name}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
        <input
          name="phone"
          defaultValue={profile.phone}
          className="h-11 w-full rounded-2xl border border-sand-300 px-3"
        />
        <Button type="submit">{t('save')}</Button>
      </form>
      <button
        className="text-sm text-danger"
        onClick={async () => {
          await fetch('/v1/me', { method: 'DELETE', credentials: 'include' });
          window.location.href = `/${locale}`;
        }}
      >
        {auth('delete')}
      </button>
    </div>
  );
}

function Travellers() {
  const t = useTranslations('account');
  const { profile } = useAccount();
  return (
    <section>
      <h1 className="text-[32px] font-extrabold leading-tight text-ink">{t('travellers')}</h1>
      <ul className="mt-3 space-y-1">
        {profile.savedTravellers.map((traveller) => (
          <li key={traveller.id}>
            {traveller.firstName} {traveller.lastName}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AccountView() {
  const [tab, setTab] = useState<AccountTab>('bookings');
  // The tab lives in `?tab=`; read after mount so server and client markup match.
  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get('tab');
    if (TABS.includes(value as AccountTab)) setTab(value as AccountTab);
  }, []);
  return (
    <AccountShell page="account" tab={tab} onTab={setTab}>
      {tab === 'bookings' ? <AccountTrips /> : tab === 'travellers' ? <Travellers /> : <Profile />}
    </AccountShell>
  );
}
