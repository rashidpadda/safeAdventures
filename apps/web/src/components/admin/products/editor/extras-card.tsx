'use client';

import { Plus, Trash2 } from 'lucide-react';
import { field, LocalizedInput } from '../../../admin-kit';
import { Button } from '../../../ui/button';
import type { AdminAddon } from '../../catalog-types';
import { EditorCard, type ProductCardProps } from './editor-card';
import { fromPriceInput, toPriceInput } from './price-input';

export function ExtrasCard({
  draft,
  set,
  onAddonChange,
}: ProductCardProps & { onAddonChange: (index: number, patch: Partial<AdminAddon>) => void }) {
  return (
    <EditorCard title="Extras">
      {draft.addons.map((addon, index) =>
        addon.remove ? null : (
          <div key={addon.id ?? `new-${index}`} className="space-y-3 rounded-2xl bg-sand-100 p-4">
            <LocalizedInput
              label={`Extra ${index + 1}`}
              value={addon.name}
              onChange={(v) => onAddonChange(index, { name: v })}
            />
            <div className="grid items-end gap-3 sm:grid-cols-4">
              <label className="text-sm font-semibold">
                Price (AED)
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className={field}
                  defaultValue={toPriceInput(addon.priceMinor)}
                  onChange={(e) =>
                    onAddonChange(index, { priceMinor: fromPriceInput(e.target.value) })
                  }
                />
              </label>
              <label className="text-sm font-semibold">
                Most per booking
                <input
                  type="number"
                  min={1}
                  className={field}
                  value={addon.maxQty}
                  onChange={(e) => onAddonChange(index, { maxQty: Number(e.target.value) })}
                />
              </label>
              <label className="flex items-center gap-2 pb-2 text-sm">
                <input
                  type="checkbox"
                  checked={addon.perPax}
                  onChange={(e) => onAddonChange(index, { perPax: e.target.checked })}
                />
                Charged per guest
              </label>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  addon.id
                    ? onAddonChange(index, { remove: true })
                    : set(
                        'addons',
                        draft.addons.filter((_, i) => i !== index),
                      )
                }
              >
                <Trash2 className="h-4 w-4" aria-hidden />
                Remove
              </Button>
            </div>
          </div>
        ),
      )}
      <Button
        variant="outline"
        size="sm"
        onClick={() =>
          set('addons', [
            ...draft.addons,
            { name: { en: '', ar: '' }, priceMinor: 0, perPax: false, maxQty: 1 },
          ])
        }
      >
        <Plus className="h-4 w-4" aria-hidden />
        Add an extra
      </Button>
    </EditorCard>
  );
}
