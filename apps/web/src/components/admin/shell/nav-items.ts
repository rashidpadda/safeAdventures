/**
 * The sidebar, as data. A screen is listed only once it exists: add its entry in the task that
 * adds its route.
 */
import type { Permission } from '@safeadventures/shared';
import { bookingsPath } from '../../../lib/admin-api/registry.ts';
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
    items: [{ id: 'products', href: '/admin/products', permission: 'catalog.write' }],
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

export function visibleNavGroups(permissions: readonly Permission[]): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => permissions.includes(item.permission)),
  })).filter((group) => group.items.length > 0);
}

export function isCurrentPath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
