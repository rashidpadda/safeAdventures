/**
 * The sidebar, as data. A screen is listed only once it exists: add its entry in the task that
 * adds its route.
 */
import type { Permission } from '@safeadventures/shared';
import {
  bookingsPath,
  moduleSource,
  type AdminModule,
  type ModuleSource,
} from '../../../lib/admin-api/registry.ts';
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
  // Filled by `ADDED`.
  { id: 'people', items: [] },
  {
    id: 'content',
    items: [
      { id: 'categories', href: '/admin/content/categories', permission: 'catalog.write' },
      { id: 'homeContent', href: '/admin/content/home', permission: 'content.write' },
      { id: 'websiteText', href: '/admin/content/website-text', permission: 'content.write' },
      { id: 'journal', href: '/admin/content/journal', permission: 'content.write' },
    ],
  },
  // Filled by `ADDED`; an empty group is not shown.
  { id: 'finance', items: [] },
  {
    id: 'system',
    items: [{ id: 'settings', href: '/admin/settings', permission: 'settings.write' }],
  },
];

type SourceOf = (module: AdminModule) => ModuleSource;

/** Screens new in Phase 2: listed only once they have data. */
const ADDED: readonly {
  module: AdminModule;
  groupId: NavGroupId;
  isFirst?: boolean;
  item: NavItem;
}[] = [
  {
    module: 'dashboard',
    groupId: 'operations',
    isFirst: true,
    item: { id: 'dashboard', href: '/admin', permission: 'bookings.read' },
  },
  {
    module: 'calendar',
    groupId: 'operations',
    item: { id: 'calendar', href: '/admin/calendar', permission: 'catalog.write' },
  },
  {
    module: 'promos',
    groupId: 'catalogue',
    item: { id: 'promos', href: '/admin/promos', permission: 'pricing.write' },
  },
  {
    module: 'customers',
    groupId: 'people',
    item: { id: 'customers', href: '/admin/customers', permission: 'bookings.read' },
  },
  {
    module: 'partners',
    groupId: 'people',
    item: { id: 'partners', href: '/admin/partners', permission: 'bookings.read' },
  },
  {
    module: 'payments',
    groupId: 'finance',
    item: { id: 'payments', href: '/admin/payments', permission: 'reports.read' },
  },
  {
    module: 'team',
    groupId: 'system',
    item: { id: 'team', href: '/admin/team', permission: 'team.manage' },
  },
];

const hasData = (source: ModuleSource) => source === 'mock' || source === 'live';

export function visibleNavGroups(
  permissions: readonly Permission[],
  sourceOf: SourceOf = moduleSource,
): NavGroup[] {
  return NAV_GROUPS.map((group) => {
    const added = ADDED.filter(
      ({ module, groupId }) => groupId === group.id && hasData(sourceOf(module)),
    );
    const first = added.filter(({ isFirst }) => isFirst).map(({ item }) => item);
    const last = added.filter(({ isFirst }) => !isFirst).map(({ item }) => item);
    const all = [...first, ...group.items, ...last];
    return { ...group, items: all.filter((item) => permissions.includes(item.permission)) };
  }).filter((group) => group.items.length > 0);
}

/** The screens of the phone's bottom bar, taken from the sidebar so the same rules apply. */
export function bottomBarItems(
  permissions: readonly Permission[],
  sourceOf: SourceOf = moduleSource,
): NavItem[] {
  return visibleNavGroups(permissions, sourceOf)
    .flatMap((group) => group.items)
    .filter((item) => item.id === 'dashboard' || item.id === 'bookings');
}

/** The menu entry an address falls under, for the phone's title bar. */
export function currentItem(
  permissions: readonly Permission[],
  pathname: string,
  sourceOf: SourceOf = moduleSource,
): NavItem | undefined {
  return visibleNavGroups(permissions, sourceOf)
    .flatMap((group) => group.items)
    .find((item) => isCurrentPath(pathname, item.href));
}

export function isCurrentPath(pathname: string, href: string): boolean {
  // Every admin address starts with "/admin", so the dashboard matches only itself.
  if (href === '/admin') return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
