'use client';

import { formatMoney } from '@safeadventures/shared';
import { Copy, Pencil } from 'lucide-react';
import { ExperiencePhoto } from '../../experience-photo';
import { Button } from '../../ui/button';
import type { AdminProduct } from '../catalog-types';

export function ProductRow({
  row,
  categoryName,
  onEdit,
  onDuplicate,
}: {
  row: AdminProduct;
  categoryName: string;
  onEdit: (row: AdminProduct) => void;
  onDuplicate: (row: AdminProduct) => Promise<void>;
}) {
  return (
    <li className="flex flex-wrap items-center gap-4 p-3">
      <span className="relative block h-14 w-20 shrink-0 overflow-hidden rounded-xl bg-brand-700">
        <ExperiencePhoto kind={row.imageKey} title="" sizes="80px" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{row.title.en}</span>
        <span className="text-xs text-ink-muted">
          {categoryName} · from {formatMoney(row.fromPriceMinor, 'AED', 'en')} · order {row.order}
        </span>
      </span>
      <span
        className={`rounded-full px-3 py-1 text-xs font-semibold ${
          row.status === 'published' ? 'bg-success/10 text-success' : 'bg-sand-100 text-ink-muted'
        }`}
      >
        {row.status === 'published' ? 'Live' : 'Hidden'}
      </span>
      <Button size="sm" variant="outline" onClick={() => onEdit(row)}>
        <Pencil className="h-4 w-4" aria-hidden />
        Edit
      </Button>
      <Button size="sm" variant="outline" onClick={() => void onDuplicate(row)}>
        <Copy className="h-4 w-4" aria-hidden />
        Duplicate
      </Button>
    </li>
  );
}
