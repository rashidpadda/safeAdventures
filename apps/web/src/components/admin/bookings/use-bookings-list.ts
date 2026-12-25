'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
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

  // The address updates a moment after a change. A second change made in that moment builds on
  // what was last asked for, not on the address still on screen.
  const address = urlFromFilters(filters);
  const latest = useRef(filters);
  useEffect(() => {
    latest.current = filtersFromUrl(new URLSearchParams(address));
  }, [address]);

  /** `push` for steps worth going back to (tab, page); `replace` while typing and picking. */
  function change(next: Partial<ListFilters>, history: 'push' | 'replace' = 'replace') {
    latest.current = withFilter(latest.current, next);
    const search = urlFromFilters(latest.current);
    router[history](search ? `${pathname}?${search}` : pathname, { scroll: false });
  }

  // An old or hand-typed page number past the end goes to the last page.
  const data = query.state.status === 'ready' ? query.state.data : null;
  const isPastEnd = data && data.page === filters.page && data.total > 0 && !data.items.length;
  const lastPage = isPastEnd ? Math.ceil(data.total / data.pageSize) : null;
  const lastPageUrl =
    lastPage === null ? null : urlFromFilters(withFilter(filters, { page: lastPage }));
  useEffect(() => {
    if (lastPageUrl === null) return;
    router.replace(lastPageUrl ? `${pathname}?${lastPageUrl}` : pathname, { scroll: false });
  }, [lastPageUrl, pathname, router]);

  return { filters, change, ...query };
}
