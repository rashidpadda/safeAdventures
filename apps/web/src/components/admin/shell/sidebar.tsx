'use client';

import type { Me } from '@safeadventures/shared';
import {
  Home,
  LayoutGrid,
  Layers,
  Newspaper,
  Settings,
  Tag,
  Ticket,
  Users,
  Type,
  type LucideIcon,
  CalendarDays,
  Percent,
  CreditCard,
  Contact,
  Handshake,
} from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { Link, usePathname } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { isCurrentPath, visibleNavGroups, type NavItemId } from './nav-items';
import { shellStrings } from './strings';

const ICONS: Record<NavItemId, LucideIcon> = {
  dashboard: LayoutGrid,
  bookings: Ticket,
  products: Tag,
  tours: Tag,
  categories: Layers,
  homeContent: Home,
  websiteText: Type,
  journal: Newspaper,
  settings: Settings,
  team: Users,
  calendar: CalendarDays,
  promos: Percent,
  payments: CreditCard,
  customers: Contact,
  partners: Handshake,
};

/** The dark admin navigation. Used as the fixed column and inside the mobile drawer. */
export function Sidebar({
  staff,
  onNavigate,
}: {
  staff: Pick<Me, 'name' | 'staffRole' | 'permissions'>;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-full flex-col gap-6 bg-ink px-3.5 py-6 text-sidebar-text">
      <BrandLogo tone="light" size="sm" tagline={shellStrings.product} className="px-2" />
      <nav aria-label={shellStrings.navigationLabel} className="flex flex-1 flex-col gap-6">
        {visibleNavGroups(staff.permissions).map((group) => (
          <div key={group.id} className={cn(group.id === 'system' && 'mt-auto')}>
            <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-sidebar-text-muted">
              {shellStrings.groups[group.id]}
            </p>
            <ul className="grid gap-0.5">
              {group.items.map((item) => {
                const Icon = ICONS[item.id];
                const isCurrent = isCurrentPath(pathname, item.href);
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={cn(
                        'flex h-11 items-center gap-3 rounded-[10px] px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-amber',
                        isCurrent ? 'bg-ivory text-ink' : 'hover:bg-white/5 hover:text-white',
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isCurrent ? 'text-terracotta' : 'text-sidebar-text-muted',
                        )}
                        aria-hidden
                      />
                      {shellStrings.items[item.id]}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="rounded-xl bg-white/5 px-3 py-2.5">
        <p className="truncate text-[13.5px] font-bold text-white">{staff.name}</p>
        <p className="text-xs text-sidebar-text-muted">{shellStrings.roles[staff.staffRole]}</p>
      </div>
    </div>
  );
}
