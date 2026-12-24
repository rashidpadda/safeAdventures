/**
 * The sidebar, as data. A screen is listed only once it exists: add its entry in the task that
 * adds its route.
 */
import type { Permission } from '@safeadventures/shared';
import { bookingsPath, moduleSource, type ModuleSource } from '../../../lib/admin-api/registry.ts';
import { shellStrings } from './strings.ts';

export type NavItemId = keyof typeof shellStrings.items;
export type NavGroupId = keyof typeof shellStrings.groups;

export interface NavItem {
  id: NavItemId;
  /** Path without the locale. */
  href: string;
  permission: Permission;
}

export interface NavGroup {
  id: NavGroupId;
  items: readonly NavItem[];
}

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    id: 'operations',
    items: [{ id: 'bookings', href: bookingsPath(), permission: 'bookings.read' }],
  },
  {
    id: 'catalogue',
    items: [
      {
        // The old screen and the new one have different names.
        id: moduleSource('tours') === 'legacy' ? 'products' : 'tours',
        href: '/admin/products',
        permission: 'catalog.write',
      },
    ],
  },
  {
    id: 'content',
    items: [
      { id: 'categories', href: '/admin/content/categories', permission: 'catalog.write' },
      { id: 'homeContent', href: '/admin/content/home', permission: 'content.write' },
      { id: 'websiteText', href: '/admin/content/website-text', permission: 'content.write' },
      { id: 'journal', href: '/admin/content/journal', permission: 'content.write' },
    ],
  },
  {
    id: 'system',
    items: [{ id: 'settings', href: '/admin/settings', permission: 'settings.write' }],
  },
];

const DASHBOARD: NavItem = { id: 'dashboard', href: '/admin', permission: 'bookings.read' };

const TEAM: NavItem = { id: 'team', href: '/admin/team', permission: 'team.manage' };

const CALENDAR: NavItem = { id: 'calendar', href: '/admin/calendar', permission: 'catalog.write' };

/** Screens new in Phase 2 are listed only once they have data. */
const hasData = (source: ModuleSource) => source === 'mock' || source === 'live';

export function visibleNavGroups(
  permissions: readonly Permission[],
  dashboardSource: ModuleSource = moduleSource('dashboard'),
  teamSource: ModuleSource = moduleSource('team'),
  calendarSource: ModuleSource = moduleSource('calendar'),
): NavGroup[] {
  return NAV_GROUPS.map((group) => {
    let all = group.items;
    if (group.id === 'operations' && hasData(dashboardSource)) all = [DASHBOARD, ...all];
    if (group.id === 'system' && hasData(teamSource)) all = [...all, TEAM];
    if (group.id === 'operations' && hasData(calendarSource)) all = [...all, CALENDAR];
    return { ...group, items: all.filter((item) => permissions.includes(item.permission)) };
  }).filter((group) => group.items.length > 0);
}

/** The screens of the phone's bottom bar, taken from the sidebar so the same rules apply. */
export function bottomBarItems(
  permissions: readonly Permission[],
  dashboardSource: ModuleSource = moduleSource('dashboard'),
): NavItem[] {
  return visibleNavGroups(permissions, dashboardSource)
    .flatMap((group) => group.items)
    .filter((item) => item.id === 'dashboard' || item.id === 'bookings');
}

export function isCurrentPath(pathname: string, href: string): boolean {
  // Every admin address starts with "/admin", so the dashboard matches only itself.
  if (href === '/admin') return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
