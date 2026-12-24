import { VARIANT_KINDS, type Variant } from '@safeadventures/shared';
import { CheckboxField, Field, Select, TextInput } from '@/components/ui/field';
import { priceBoxesOf, type PackageErrors, type PackageForm } from '../draft/package-form';
import { packageStrings as words } from '../draft/package-strings';

const NUMBERS = ['minPax', 'maxPax', 'capacity', 'cutoffMinutes'] as const;

/** The boxes of a package, for the card of a stored one and the dialog of a new one. */
export function PackageFields({
  idPrefix,
  variant,
  form,
  errors,
  mayPrice,
  switches,
  onChange,
}: {
  idPrefix: string;
  /** Its stored prices decide which price boxes to offer; a new package has none. */
  variant: Pick<Variant, 'prices'>;
  form: PackageForm;
  errors: PackageErrors;
  mayPrice: boolean;
  switches: readonly ('allowChild' | 'allowInfant' | 'isActive')[];
  onChange: (patch: Partial<PackageForm>) => void;
}) {
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field id={id('name')} label={words.fields.name} error={errors.name}>
        {(field) => (
          <TextInput
            {...field}
            maxLength={120}
            value={form.name}
            onChange={(event) => onChange({ name: event.target.value })}
          />
        )}
      </Field>
      <Field id={id('kind')} label={words.fields.kind} error={errors.kind}>
        {(field) => (
          <Select
            {...field}
            value={form.kind}
            onChange={(event) => {
              const kind = VARIANT_KINDS.find((entry) => entry === event.target.value);
              if (kind) onChange({ kind });
            }}
          >
            {VARIANT_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {words.kinds[kind]}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {NUMBERS.map((key) => (
        <Field key={key} id={id(key)} label={words.fields[key]} error={errors[key]}>
          {(field) => (
            <TextInput
              {...field}
              type="number"
              inputMode="numeric"
              value={form[key]}
              onChange={(event) => onChange({ [key]: event.target.value })}
            />
          )}
        </Field>
      ))}
      <Field
        id={id('slots')}
        label={words.fields.slots}
        hint={words.times}
        error={errors.slots}
        className="sm:col-span-2"
      >
        {(field) => (
          <TextInput
            {...field}
            value={form.slots}
            onChange={(event) => onChange({ slots: event.target.value })}
          />
        )}
      </Field>
      <fieldset disabled={!mayPrice} className="min-w-0 sm:col-span-2">
        <legend className="mb-2 text-[13px] font-semibold">{words.fields.prices}</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {priceBoxesOf(variant, form).map((paxType) => (
            <Field key={paxType} id={id(paxType)} label={words.pax[paxType]}>
              {(field) => (
                <TextInput
                  {...field}
                  inputMode="decimal"
                  value={form.prices[paxType] ?? ''}
                  onChange={(event) =>
                    onChange({ prices: { ...form.prices, [paxType]: event.target.value } })
                  }
                />
              )}
            </Field>
          ))}
        </div>
        {errors.prices ? (
          <p role="alert" className="mt-2 text-[13px] font-medium text-danger">
            {errors.prices}
          </p>
        ) : null}
        {mayPrice ? null : <p className="mt-2 text-[13px] text-ink-muted">{words.noPricing}</p>}
      </fieldset>
      <div className="flex flex-wrap gap-x-6 sm:col-span-2">
        {switches.map((key) => (
          <CheckboxField
            key={key}
            id={id(key)}
            label={words.fields[key]}
            checked={form[key]}
            onChange={(event) => onChange({ [key]: event.target.checked })}
          />
        ))}
      </div>
    </div>
  );
}
