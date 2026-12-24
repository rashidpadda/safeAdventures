'use client';

import { useEffect, useState } from 'react';
import { CategoriesPanel } from './admin/categories/categories-panel';
import { SiteSettingsForm } from './admin/settings/site-settings-form';
import { ProductList } from './admin/products/product-list';
import { AdminView } from './account-panels';
import { HomeContentTab } from './admin-home-content';
import { JournalTab } from './admin-journal';
import { WebsiteTextTab } from './admin-text';

const TABS = [
  ['bookings', 'Bookings'],
  ['products', 'Products and prices'],
  ['services', 'Services'],
  ['home', 'Home page content'],
  ['text', 'Website text'],
  ['journal', 'Journal'],
  ['site', 'Site and sections'],
] as const;
type Tab = (typeof TABS)[number][0];

export function AdminConsole() {
  const [tab, setTab] = useState<Tab>('bookings');
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    void fetch('/v1/admin/summary', { credentials: 'include' }).then((response) =>
      setAllowed(response.ok),
    );
  }, []);

  if (allowed === null) return null;
  if (!allowed) return <AdminView />;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10" dir="ltr" lang="en">
      <div role="tablist" aria-label="Admin" className="flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-full border px-4 py-2 text-sm font-medium ${
              tab === key ? 'border-gold bg-gold text-jet' : 'border-sand-300 bg-surface'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-ink-muted">
        Saved changes show on the website within about 30 seconds.
      </p>
      <div className="mt-6">
        {tab === 'bookings' ? <AdminView /> : null}
        {tab === 'products' ? <ProductList /> : null}
        {tab === 'services' ? <CategoriesPanel /> : null}
        {tab === 'home' ? <HomeContentTab /> : null}
        {tab === 'text' ? <WebsiteTextTab /> : null}
        {tab === 'journal' ? <JournalTab /> : null}
        {tab === 'site' ? <SiteSettingsForm /> : null}
      </div>
    </div>
  );
}
