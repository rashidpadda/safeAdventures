'use client';

import { useStaff } from '@/components/admin/shell/staff-context';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { toursClient } from '@/components/admin/tours/tours-client';
import { Button } from '@/components/ui/button';
import { moduleSource } from '@/lib/admin-api/registry';
import { bookingsStrings as words } from './strings';

interface TourFilterProps {
  value: string | undefined;
  onChange: (productId: string | undefined) => void;
  className: string;
}

/** A filter that is on must be seen and removable, even without the tour names. */
function ClearTour({ value, onChange }: TourFilterProps) {
  if (!value) return null;
  return (
    <Button variant="outline" size="sm" onClick={() => onChange(undefined)}>
      {words.showAllTours}
    </Button>
  );
}

function TourSelect(props: TourFilterProps) {
  const { value, onChange, className } = props;
  const { state } = useClientQuery('tour-names', async () => (await toursClient()).list());
  // Without the names there is nothing to choose from; the list works without this filter.
  if (state.status !== 'ready') return <ClearTour {...props} />;
  const isUnknown = value !== undefined && !state.data.some((tour) => tour.id === value);
  return (
    <label className="flex items-center gap-2 text-sm font-semibold">
      {words.tour}
      <select
        className={className}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || undefined)}
      >
        <option value="">{words.allTours}</option>
        {isUnknown ? <option value={value}>{words.unknownTour}</option> : null}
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
export function TourFilter(props: TourFilterProps) {
  const { permissions } = useStaff();
  const source = moduleSource('tours');
  const hasNames = source === 'mock' || source === 'live';
  return hasNames && permissions.includes('catalog.write') ? (
    <TourSelect {...props} />
  ) : (
    <ClearTour {...props} />
  );
}
