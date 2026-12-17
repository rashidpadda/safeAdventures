'use client';

import { X } from 'lucide-react';
import type { ActiveFilter } from '@/lib/listing-filters';

/**
 * Removable tags for the active filters (desktop results header). Each tag is one button, at least
 * 44px tall, whose accessible name says what removing it does. Renders nothing without tags.
 */
export function ListingActiveTags({
  tags,
  listLabel,
  labelFor,
  removeLabel,
  onRemove,
  className,
}: {
  tags: readonly ActiveFilter[];
  /** Accessible name of the list, for example "Active filters". */
  listLabel: string;
  /** Visible text of a tag, already translated. */
  labelFor: (tag: ActiveFilter) => string;
  /** Accessible name for removing a tag, for example "Remove filter: Shared". */
  removeLabel: (label: string) => string;
  onRemove: (tag: ActiveFilter) => void;
  className?: string;
}) {
  if (!tags.length) return null;
  return (
    <ul className={className ?? 'flex flex-wrap gap-2'} aria-label={listLabel}>
      {tags.map((tag) => {
        const label = labelFor(tag);
        return (
          <li key={`${tag.group}:${tag.value}`}>
            <button
              type="button"
              aria-label={removeLabel(label)}
              onClick={() => onRemove(tag)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-4 text-sm font-semibold text-ink shadow-[0_0_0_1.5px_var(--line)] transition-colors hover:bg-stone"
            >
              {label}
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
