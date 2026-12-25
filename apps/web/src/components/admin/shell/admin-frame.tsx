'use client';

import type { ReactNode } from 'react';
import { usePathname } from '@/i18n/routing';
import { moduleSource } from '@/lib/admin-api/registry';
import { BottomBar } from './bottom-bar';
import { currentItem } from './nav-items';
import { menuButton, MobileNav } from './mobile-nav';
import { Sidebar } from './sidebar';
import { useStaff } from './staff-context';
import { shellStrings } from './strings';
import { TopBar } from './top-bar';

/** Screens whose saves reach the website. A screen on sample data saves nowhere. */
const WEBSITE_SCREENS = [
  ...(moduleSource('tours') === 'mock' ? [] : ['/admin/products']),
  '/admin/content',
  // The earlier form under the settings always saves for real.
  moduleSource('settings') === 'mock' ? '/admin/settings/website' : '/admin/settings',
];

/** The admin's page layout. English and left-to-right in both locales (PHASE2_PLAN, OQ2). */
export function AdminFrame({ children }: { children: ReactNode }) {
  const staff = useStaff();
  const pathname = usePathname();
  const savesToWebsite = WEBSITE_SCREENS.some((screen) => pathname.startsWith(screen));
  const current = currentItem(staff.permissions, pathname);
  // The phone's boards call the dashboard "Today".
  const title =
    current?.id === 'dashboard' ? shellStrings.today : current && shellStrings.items[current.id];
  return (
    <div dir="ltr" lang="en" className="flex min-h-screen bg-ivory text-ink">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-ink focus:px-4 focus:py-3 focus:font-bold focus:text-white"
      >
        {shellStrings.skipToContent}
      </a>
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 overflow-y-auto bg-ink lg:block">
        <Sidebar staff={staff} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          staffName={staff.name}
          title={title}
          start={<MobileNav staff={staff} trigger={menuButton} />}
        />
        {/* On phones, a focused control scrolls clear of the bottom bar. */}
        <main
          id="content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 max-sm:[&_:focus]:scroll-mb-24 lg:px-10"
        >
          {children}
          {/* Only where saving changes the website; never under sample data. */}
          {savesToWebsite ? (
            <p className="mt-8 text-xs text-ink-muted">{shellStrings.savedNote}</p>
          ) : null}
        </main>
        <BottomBar staff={staff} />
      </div>
    </div>
  );
}
