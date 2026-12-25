'use client';

import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { controlClass } from '@/components/ui/field';
import { cn } from '@/lib/cn';
import { toursStrings as words } from './strings';
import { toursClient } from './tours-client';

/** Narrows the list to one service. An empty value means every service. */
export function ServiceFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (slug: string) => void;
}) {
  const { state } = useClientQuery('services', async () => (await toursClient()).listServices());
  // Without the names there is nothing to choose from; the list works without this filter.
  if (state.status !== 'ready') return null;
  return (
    <label className="flex items-center gap-2 text-sm font-semibold">
      {words.service}
      <select
        className={cn(controlClass, 'h-11 w-auto pe-8 text-sm')}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{words.allServices}</option>
        {state.data.map((service) => (
          <option key={service.slug} value={service.slug}>
            {service.name.en}
          </option>
        ))}
      </select>
    </label>
  );
}
