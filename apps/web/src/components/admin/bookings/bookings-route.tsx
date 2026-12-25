'use client';

import { AdminView } from '@/components/admin/bookings-classic/admin-view';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { moduleSource, type ModuleSource } from '@/lib/admin-api/registry';
import { BookingsScreen } from './bookings-screen';

function screenFor(source: ModuleSource) {
  switch (source) {
    case 'mock':
    case 'live':
      return <BookingsScreen />;
    case 'legacy':
      return <AdminView />;
    case 'unavailable':
      return <StatePanel kind="unavailable" />;
    default: {
      const never: never = source;
      return never;
    }
  }
}

/** `/admin/bookings`: the registry decides between the new screen and the old one. */
export function BookingsRoute() {
  return screenFor(moduleSource('bookings'));
}
