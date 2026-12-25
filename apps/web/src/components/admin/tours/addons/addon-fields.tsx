import { Field, Select, TextInput } from '@/components/ui/field';
import type { AddonErrors, AddonForm } from './addon-form';
import { addonStrings as words } from './strings';

export function AddonFields({
  form,
  errors,
  onChange,
}: {
  form: AddonForm;
  errors: AddonErrors;
  onChange: (patch: Partial<AddonForm>) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field id="addon-name" label={words.fields.name} error={errors.name}>
        {(field) => (
          <TextInput
            {...field}
            value={form.name}
            onChange={(event) => onChange({ name: event.target.value })}
          />
        )}
      </Field>
      <Field id="addon-name-ar" label={words.fields.nameAr}>
        {(field) => (
          <TextInput
            {...field}
            dir="rtl"
            lang="ar"
            maxLength={160}
            value={form.nameAr}
            onChange={(event) => onChange({ nameAr: event.target.value })}
          />
        )}
      </Field>
      <Field id="addon-price" label={words.fields.price} error={errors.price}>
        {(field) => (
          <TextInput
            {...field}
            inputMode="decimal"
            value={form.price}
            onChange={(event) => onChange({ price: event.target.value })}
          />
        )}
      </Field>
      <Field id="addon-charged" label={words.fields.perPax}>
        {(field) => (
          <Select
            {...field}
            value={form.perPax ? 'guest' : 'booking'}
            onChange={(event) => onChange({ perPax: event.target.value === 'guest' })}
          >
            <option value="guest">{words.perPax}</option>
            <option value="booking">{words.once}</option>
          </Select>
        )}
      </Field>
      <Field id="addon-most" label={words.fields.maxQty} error={errors.maxQty}>
        {(field) => (
          <TextInput
            {...field}
            type="number"
            inputMode="numeric"
            value={form.maxQty}
            onChange={(event) => onChange({ maxQty: event.target.value })}
          />
        )}
      </Field>
    </div>
  );
}
