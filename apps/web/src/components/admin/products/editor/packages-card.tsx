'use client';

import { field, LocalizedInput } from '../../../admin-kit';
import type { AdminProduct, AdminVariant } from '../../catalog-types';
import { EditorCard } from './editor-card';
import { fromPriceInput, toPriceInput } from './price-input';

const PAX_LABELS: Record<string, string> = {
  adult: 'Adult',
  child: 'Child',
  infant: 'Infant',
  vehicle: 'Per car',
};

export function PackagesCard({
  draft,
  onVariantChange,
}: {
  draft: AdminProduct;
  onVariantChange: (index: number, patch: Partial<AdminVariant>) => void;
}) {
  return (
    <EditorCard title="Packages and prices (AED)">
      {draft.variants.map((variant, index) => (
        <div key={variant.id} className="space-y-3 rounded-2xl bg-sand-100 p-4">
          <LocalizedInput
            label={`Package ${index + 1}`}
            value={variant.name}
            onChange={(v) => onVariantChange(index, { name: v })}
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(variant.prices).map(([paxType, minor]) => (
              <label key={paxType} className="text-sm font-semibold">
                {PAX_LABELS[paxType] ?? paxType} price
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className={field}
                  defaultValue={toPriceInput(minor)}
                  onChange={(e) =>
                    onVariantChange(index, {
                      prices: { ...variant.prices, [paxType]: fromPriceInput(e.target.value) },
                    })
                  }
                />
              </label>
            ))}
            <label className="text-sm font-semibold">
              Bookings per time slot
              <input
                type="number"
                min={1}
                className={field}
                value={variant.capacity}
                onChange={(e) => onVariantChange(index, { capacity: Number(e.target.value) })}
              />
            </label>
            <label className="text-sm font-semibold">
              Minimum guests
              <input
                type="number"
                min={1}
                className={field}
                value={variant.minPax}
                onChange={(e) => onVariantChange(index, { minPax: Number(e.target.value) })}
              />
            </label>
            <label className="text-sm font-semibold">
              Maximum guests
              <input
                type="number"
                min={1}
                className={field}
                value={variant.maxPax}
                onChange={(e) => onVariantChange(index, { maxPax: Number(e.target.value) })}
              />
            </label>
          </div>
          <label className="block text-sm font-semibold">
            Start times, separated by commas (24-hour, e.g. 08:00, 15:30)
            <input
              className={field}
              defaultValue={variant.slots.join(', ')}
              onChange={(e) =>
                onVariantChange(index, {
                  slots: e.target.value
                    .split(',')
                    .map((slot) => slot.trim())
                    .filter(Boolean),
                })
              }
            />
          </label>
        </div>
      ))}
    </EditorCard>
  );
}
