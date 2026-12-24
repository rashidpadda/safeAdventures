'use client';

import { useStaff } from '@/components/admin/shell/staff-context';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { toursClient } from '@/components/admin/tours/tours-client';
import { moduleSource } from '@/lib/admin-api/registry';
import { bookingsStrings as words } from './strings';

function TourSelect({
  value,
  onChange,
  className,
}: {
  value: string | undefined;
  onChange: (productId: string | undefined) => void;
  className: string;
}) {
  const { state } = useClientQuery('tour-names', async () => (await toursClient()).list());
  // Without the names there is nothing to choose from; the list works without this filter.
  if (state.status !== 'ready') return null;
  return (
    <label className="flex items-center gap-2 text-sm font-semibold">
      {words.tour}
      <select
        className={className}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || undefined)}
      >
        <option value="">{words.allTours}</option>
        {state.data.map((tour) => (
          <option key={tour.id} value={tour.id}>
            {tour.title.en}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Tour names come from the catalogue, so this needs a tours client and `catalog.write`. */
export function TourFilter(props: Parameters<typeof TourSelect>[0]) {
  const { permissions } = useStaff();
  const source = moduleSource('tours');
  const hasNames = source === 'mock' || source === 'live';
  return hasNames && permissions.includes('catalog.write') ? <TourSelect {...props} /> : null;
}
