import type { ReactNode } from 'react';
import type { AdminProduct } from '../../catalog-types';

/** Changes one field of the product being edited. */
export type UpdateProduct = <Key extends keyof AdminProduct>(
  key: Key,
  value: AdminProduct[Key],
) => void;

export interface ProductCardProps {
  draft: AdminProduct;
  set: UpdateProduct;
}

/** A titled card of the old product editor, kept as it looked before the move. */
export function EditorCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-4 rounded-3xl border border-sand-300 bg-surface p-5">
      <h2 className="font-display text-2xl">{title}</h2>
      {children}
    </div>
  );
}
