'use client';

import { useEffect, useState } from 'react';
import { AccountTrips } from './account-trips';
import { ProfilePanel } from './profile-panel';
import { SavedTravellers } from './saved-travellers';
import { AccountShell, type AccountTab } from './account-shell';

const TABS: AccountTab[] = ['bookings', 'travellers', 'profile'];

export function AccountView() {
  const [tab, setTab] = useState<AccountTab>('bookings');
  // The tab lives in `?tab=`; read after mount so server and client markup match.
  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get('tab');
    if (TABS.includes(value as AccountTab)) setTab(value as AccountTab);
  }, []);
  return (
    <AccountShell page="account" tab={tab} onTab={setTab}>
      {tab === 'bookings' ? (
        <AccountTrips />
      ) : tab === 'travellers' ? (
        <SavedTravellers />
      ) : (
        <ProfilePanel />
      )}
    </AccountShell>
  );
}
