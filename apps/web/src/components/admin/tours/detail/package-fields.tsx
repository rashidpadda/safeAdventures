import { VARIANT_KINDS, type Variant } from '@safeadventures/shared';
import { CheckboxField, Field, Select, TextInput } from '@/components/ui/field';
import { priceBoxesOf, type PackageErrors, type PackageForm } from '../draft/package-form';
import { packageStrings as words } from '../draft/package-strings';
import { PriceInput, priceNote } from './price-input';

export interface PackageFieldsProps {
  idPrefix: string;
  /** Its stored prices decide which price boxes to offer; a new package has none. */
  variant: Pick<Variant, 'prices'>;
  form: PackageForm;
  /** The saved values, to show the old price beside a changed one. */
  saved?: PackageForm;
  errors: PackageErrors;
  mayPrice: boolean;
  switches: readonly ('allowChild' | 'allowInfant' | 'isActive')[];
  /** Under a table row, which already holds the prices and the capacity. */
  isInRow?: boolean;
  onChange: (patch: Partial<PackageForm>) => void;
}

const NUMBERS = ['minPax', 'maxPax', 'capacity', 'cutoffMinutes'] as const;

function Basics({ idPrefix, form, errors, isInRow, onChange }: PackageFieldsProps) {
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <>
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
      <Field id={id('name-ar')} label={words.fields.nameAr}>
        {(field) => (
          <TextInput
            {...field}
            dir="rtl"
            lang="ar"
            maxLength={120}
            value={form.nameAr}
            onChange={(event) => onChange({ nameAr: event.target.value })}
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
      {NUMBERS.filter((key) => !(isInRow && key === 'capacity')).map((key) => (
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
    </>
  );
}

function Prices({
  idPrefix,
  variant,
  form,
  saved,
  errors,
  mayPrice,
  onChange,
}: PackageFieldsProps) {
  return (
    <fieldset disabled={!mayPrice} className="min-w-0 sm:col-span-2">
      <legend className="mb-2 text-[13px] font-semibold">{words.fields.prices}</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        {priceBoxesOf(variant, form).map((paxType) => (
          <Field
            key={paxType}
            id={`${idPrefix}-${paxType}`}
            label={words.pax[paxType]}
            hint={priceNote(paxType, form, saved)}
          >
            {(field) => (
              <PriceInput
                {...field}
                aria-invalid={errors.prices ? true : undefined}
                paxType={paxType}
                form={form}
                onChange={onChange}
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
  );
}

/** The boxes of a package: in its card, under its table row, or in the new package dialog. */
export function PackageFields(props: PackageFieldsProps) {
  const { idPrefix, form, switches, isInRow, onChange } = props;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Basics {...props} />
      {isInRow ? null : <Prices {...props} />}
      <div className="flex flex-wrap gap-x-6 sm:col-span-2">
        {switches.map((key) => (
          <CheckboxField
            key={key}
            id={`${idPrefix}-${key}`}
            label={words.fields[key]}
            checked={form[key]}
            onChange={(event) => onChange({ [key]: event.target.checked })}
          />
        ))}
      </div>
    </div>
  );
}
