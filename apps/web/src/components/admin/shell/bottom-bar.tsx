'use client';

import type { Me } from '@safeadventures/shared';
import { Home, Menu, Ticket } from 'lucide-react';
import { Link, usePathname } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { MobileNav } from './mobile-nav';
import { bottomBarItems, isCurrentPath } from './nav-items';
import { shellStrings } from './strings';

const ENTRY =
  'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-ink';

/**
 * Phones only. It sits at the end of the page's flow and sticks to the bottom of the window, so it
 * never covers the last of the content.
 */
export function BottomBar({ staff }: { staff: Me }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={shellStrings.shortcutsLabel}
      className="sticky bottom-0 z-30 flex border-t border-line bg-surface px-1 pb-[max(10px,env(safe-area-inset-bottom))] pt-1.5 sm:hidden"
    >
      {bottomBarItems(staff.permissions).map((item) => {
        const isCurrent = isCurrentPath(pathname, item.href);
        const Icon = item.id === 'dashboard' ? Home : Ticket;
        return (
          <Link
            key={item.id}
            href={item.href}
            aria-current={isCurrent ? 'page' : undefined}
            className={cn(ENTRY, isCurrent ? 'text-terracotta-deep' : 'text-ink-muted')}
          >
            <Icon className="h-[22px] w-[22px]" aria-hidden />
            {item.id === 'dashboard' ? shellStrings.today : shellStrings.items[item.id]}
          </Link>
        );
      })}
      <MobileNav
        staff={staff}
        trigger={
          <button type="button" className={cn(ENTRY, 'text-ink-muted')}>
            <Menu className="h-[22px] w-[22px]" aria-hidden />
            {shellStrings.more}
          </button>
        }
      />
    </nav>
  );
}
