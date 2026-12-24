'use client';

import { ORDER_SORTS } from '@safeadventures/shared';
import { useEffect, useState } from 'react';
import { FilterBar } from '@/components/admin/ui/filter-bar';
import { controlClass } from '@/components/ui/field';
import { cn } from '@/lib/cn';
import type { ListFilters } from './list-url';
import { bookingsStrings as words } from './strings';
import { TourFilter } from './tour-filter';

const CONTROL = cn(controlClass, 'h-11 w-auto text-sm');
const SEARCH_PAUSE_MS = 300;

export function BookingsFilters({
  filters,
  onChange,
}: {
  filters: ListFilters;
  onChange: (change: Partial<ListFilters>) => void;
}) {
  const [text, setText] = useState(filters.q ?? '');
  // Back and reload change the address: the box follows it. The address holds the trimmed words,
  // so it must not overwrite a box that only differs by the space being typed.
  useEffect(() => {
    const stored = filters.q ?? '';
    setText((typed) => (typed.trim() === stored ? typed : stored));
  }, [filters.q]);
  useEffect(() => {
    if (text.trim() === (filters.q ?? '')) return;
    const timer = setTimeout(() => onChange({ q: text.trim() }), SEARCH_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text, filters.q, onChange]);

  return (
    <FilterBar searchLabel={words.search} searchValue={text} onSearchChange={setText}>
      {(['tripFrom', 'tripTo'] as const).map((key) => (
        <label key={key} className="flex items-center gap-2 text-sm font-semibold">
          {words[key]}
          <input
            type="date"
            className={CONTROL}
            value={filters[key] ?? ''}
            onChange={(event) => onChange({ [key]: event.target.value || undefined })}
          />
        </label>
      ))}
      <TourFilter
        className={cn(CONTROL, 'max-w-[220px] pe-8')}
        value={filters.productId}
        onChange={(productId) => onChange({ productId })}
      />
      <label className="flex items-center gap-2 text-sm font-semibold">
        {words.sort}
        <select
          className={cn(CONTROL, 'pe-8')}
          value={filters.sort}
          onChange={(event) =>
            onChange({ sort: ORDER_SORTS.find((sort) => sort === event.target.value) })
          }
        >
          {ORDER_SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {words.sorts[sort]}
            </option>
          ))}
        </select>
      </label>
    </FilterBar>
  );
}
