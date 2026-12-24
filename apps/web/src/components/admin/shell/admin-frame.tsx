'use client';

import type { ReactNode } from 'react';
import { MobileNav } from './mobile-nav';
import { Sidebar } from './sidebar';
import { useStaff } from './staff-context';
import { shellStrings } from './strings';
import { TopBar } from './top-bar';

/** The admin's page layout. English and left-to-right in both locales (PHASE2_PLAN, OQ2). */
export function AdminFrame({ children }: { children: ReactNode }) {
  const staff = useStaff();
  return (
    <div dir="ltr" lang="en" className="flex min-h-screen bg-ivory text-ink">
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 overflow-y-auto bg-ink lg:block">
        <Sidebar staff={staff} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar staffName={staff.name} start={<MobileNav staff={staff} />} />
        <main id="content" className="mx-auto w-full max-w-6xl px-4 py-8 lg:px-10">
          {children}
          <p className="mt-8 text-xs text-ink-muted">{shellStrings.savedNote}</p>
        </main>
      </div>
    </div>
  );
}
