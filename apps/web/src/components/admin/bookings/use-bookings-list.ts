'use client';

import { useSearchParams } from 'next/navigation';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { usePathname, useRouter } from '@/i18n/routing';
import { bookingsClient } from './bookings-client';
import { filtersFromUrl, urlFromFilters, withFilter, type ListFilters } from './list-url';

/** The list and its filters. The address is the only place the filters are kept. */
export function useBookingsList() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = filtersFromUrl(params);
  const query = useClientQuery(urlFromFilters(filters), async () =>
    (await bookingsClient()).list(filters),
  );

  /** `push` for steps worth going back to (tab, page); `replace` while typing and picking. */
  function change(next: Partial<ListFilters>, history: 'push' | 'replace' = 'replace') {
    const search = urlFromFilters(withFilter(filters, next));
    router[history](search ? `${pathname}?${search}` : pathname, { scroll: false });
  }

  return { filters, change, ...query };
}
