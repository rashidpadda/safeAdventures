'use client';

import { field, LocalizedInput } from '../../../admin-kit';
import type { AdminProduct } from '../../catalog-types';
import { EditorCard } from './editor-card';

export function VehicleCard({
  vehicle,
  onChange,
}: {
  vehicle: NonNullable<AdminProduct['vehicle']>;
  onChange: (vehicle: NonNullable<AdminProduct['vehicle']>) => void;
}) {
  return (
    <EditorCard title="Car details">
      <LocalizedInput
        label="Model"
        value={vehicle.model}
        onChange={(v) => onChange({ ...vehicle, model: v })}
      />
      <LocalizedInput
        label="Class (used for the filter chips)"
        value={vehicle.className}
        onChange={(v) => onChange({ ...vehicle, className: v })}
      />
      <div className="grid gap-3 md:grid-cols-2">
        <label className="text-sm font-semibold">
          Seats
          <input
            type="number"
            min={1}
            className={field}
            value={vehicle.seats}
            onChange={(e) => onChange({ ...vehicle, seats: Number(e.target.value) })}
          />
        </label>
        <label className="text-sm font-semibold">
          Bags
          <input
            type="number"
            min={0}
            className={field}
            value={vehicle.luggage}
            onChange={(e) => onChange({ ...vehicle, luggage: Number(e.target.value) })}
          />
        </label>
      </div>
    </EditorCard>
  );
}
