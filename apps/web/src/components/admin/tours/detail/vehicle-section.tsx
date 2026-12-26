import { Card } from '@/components/admin/ui/card';
import { Field, TextInput } from '@/components/ui/field';
import type { TourDraft } from '../draft/use-tour-draft';
import { boxValue, typedNumber } from './number-input';
import { tourDetailStrings as words } from './strings';

const NAMES = [
  ['model', words.arabic.vehicleModel, 120],
  ['className', words.arabic.vehicleClass, 80],
] as const;
const COUNTS = [
  ['seats', words.seats],
  ['luggage', words.bags],
] as const;

/** The car of a transfer or chauffeur tour. Only a tour that has one shows it. */
export function VehicleSection({ draft }: { draft: TourDraft }) {
  const { values, errors, edit, isBusy } = draft;
  const { vehicle } = values;
  if (!vehicle) return null;
  return (
    <Card title={words.vehicle}>
      <fieldset disabled={isBusy} className="grid gap-4 sm:grid-cols-2">
        {NAMES.map(([key, label, maxLength]) => (
          <Field key={key} id={`tour-vehicle-${key}`} label={label} error={errors.vehicle}>
            {(field) => (
              <TextInput
                {...field}
                maxLength={maxLength}
                value={vehicle[key].en}
                onChange={(event) =>
                  edit('vehicle', {
                    ...vehicle,
                    [key]: { ...vehicle[key], en: event.target.value },
                  })
                }
              />
            )}
          </Field>
        ))}
        {COUNTS.map(([key, label]) => (
          <Field key={key} id={`tour-vehicle-${key}`} label={label}>
            {(field) => (
              <TextInput
                {...field}
                type="number"
                inputMode="numeric"
                value={boxValue(vehicle[key])}
                onChange={(event) =>
                  edit('vehicle', { ...vehicle, [key]: typedNumber(event.target.value) })
                }
              />
            )}
          </Field>
        ))}
      </fieldset>
    </Card>
  );
}
