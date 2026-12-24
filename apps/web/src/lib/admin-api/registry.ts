/**
 * The one place that says where each admin module gets its data
 * (docs/ENGINEERING_STANDARDS.md, section 2). Also imported by next.config.ts, so keep it
 * free of imports.
 */
export const ADMIN_MODULES = [
  'dashboard',
  'bookings',
  'tours',
  'calendar',
  'customers',
  'partners',
  'payments',
  'promos',
  'team',
  'settings',
] as const;
export type AdminModule = (typeof ADMIN_MODULES)[number];

/** `live`: real API. `mock`: sample data. `legacy`: the Phase 1 screen. */
export type ModuleSource = 'live' | 'mock' | 'legacy' | 'unavailable';

/** A module is flipped to live by the last Phase 2 API task of its group. */
const LIVE_MODULES: readonly AdminModule[] = [];
const MODULES_WITH_LEGACY_SCREEN: readonly AdminModule[] = ['bookings', 'tours', 'settings'];

export const isMockDataEnabled = process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock';

export function moduleSource(adminModule: AdminModule, isMock = isMockDataEnabled): ModuleSource {
  if (LIVE_MODULES.includes(adminModule)) return 'live';
  if (isMock) return 'mock';
  return MODULES_WITH_LEGACY_SCREEN.includes(adminModule) ? 'legacy' : 'unavailable';
}

/** Throws when a production build would ship sample data. Only e2e may opt in, never the live site. */
export function assertMockDataAllowed(env: Record<string, string | undefined>): void {
  if (env.NEXT_PUBLIC_ADMIN_DATA !== 'mock' || env.NODE_ENV === 'development') return;
  if (env.ADMIN_ALLOW_MOCK_BUILD === '1' && env.VERCEL_ENV !== 'production') return;
  throw new Error(
    'NEXT_PUBLIC_ADMIN_DATA=mock is not allowed in a production build. Unset it to build.',
  );
}

/**
 * Where the sidebar and `/admin` send people for bookings. A build without new bookings screens
 * keeps the address it always had (PHASE2_PLAN, "Release safety").
 */
export function bookingsPath(source: ModuleSource = moduleSource('bookings')): string {
  return source === 'legacy' ? '/admin/bookings-classic' : '/admin/bookings';
}
