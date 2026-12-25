import type { Product } from '@safeadventures/shared';
import { CheckboxField, Field, Select, TextInput } from '@/components/ui/field';
import { packageStrings } from '../draft/package-strings';
import type { RuleErrors, RuleForm } from './rule-form';
import { ruleStrings as words } from './strings';

export interface RuleFieldsProps {
  variants: Product['variants'];
  form: RuleForm;
  errors: RuleErrors;
  /** A stored rule stays on its package. */
  isStored: boolean;
  onChange: (patch: Partial<RuleForm>) => void;
}

const MODES = ['amount', 'percent'] as const;

function Target({ variants, form, isStored, onChange }: RuleFieldsProps) {
  const variant = variants.find((entry) => entry.id === form.variantId);
  return (
    <>
      <Field id="rule-package" label={words.fields.variantId}>
        {(field) => (
          <Select
            {...field}
            disabled={isStored}
            value={form.variantId}
            onChange={(event) => {
              const next = variants.find((entry) => entry.id === event.target.value);
              const paxType = next?.prices[0]?.paxType ?? 'adult';
              onChange({ variantId: event.target.value, paxType });
            }}
          >
            {variants.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name.en}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field id="rule-guest" label={words.fields.paxType}>
        {(field) => (
          <Select
            {...field}
            value={form.paxType}
            onChange={(event) => {
              const price = variant?.prices.find((entry) => entry.paxType === event.target.value);
              if (price) onChange({ paxType: price.paxType });
            }}
          >
            {(variant?.prices ?? []).map(({ paxType }) => (
              <option key={paxType} value={paxType}>
                {packageStrings.pax[paxType]}
              </option>
            ))}
            {/* A stored rule whose guest type the package has since dropped. */}
            {variant?.prices.some((price) => price.paxType === form.paxType) ? null : (
              <option value={form.paxType}>
                {words.notOnPackage(packageStrings.pax[form.paxType])}
              </option>
            )}
          </Select>
        )}
      </Field>
    </>
  );
}

function Conditions({ form, errors, onChange }: RuleFieldsProps) {
  return (
    <>
      {(['validFrom', 'validTo'] as const).map((key) => (
        <Field key={key} id={`rule-${key}`} label={words.fields[key]} error={errors[key]}>
          {(field) => (
            <TextInput
              {...field}
              type="date"
              value={form[key]}
              onChange={(event) => onChange({ [key]: event.target.value })}
            />
          )}
        </Field>
      ))}
      <fieldset className="min-w-0 sm:col-span-2">
        <legend className="mb-1 text-[13px] font-semibold">{words.fields.days}</legend>
        <div className="flex flex-wrap gap-x-4">
          {words.days.map((label, day) => (
            <CheckboxField
              key={label}
              id={`rule-day-${day}`}
              label={label}
              checked={form.days.includes(day)}
              onChange={(event) =>
                onChange({
                  days: event.target.checked
                    ? [...form.days, day]
                    : form.days.filter((entry) => entry !== day),
                })
              }
            />
          ))}
        </div>
      </fieldset>
      {(['leadDays', 'priority'] as const).map((key) => (
        <Field key={key} id={`rule-${key}`} label={words.fields[key]} error={errors[key]}>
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
    </>
  );
}

export function RuleFields(props: RuleFieldsProps) {
  const { form, errors, onChange } = props;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Target {...props} />
      <Field id="rule-mode" label={words.fields.mode}>
        {(field) => (
          <Select
            {...field}
            value={form.mode}
            onChange={(event) => {
              const mode = MODES.find((entry) => entry === event.target.value);
              if (mode) onChange({ mode, value: '' });
            }}
          >
            {MODES.map((mode) => (
              <option key={mode} value={mode}>
                {words.modes[mode]}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field id="rule-value" label={words.fields.value} error={errors.value}>
        {(field) => (
          <TextInput
            {...field}
            // Text, so a minus sign can be typed on every keyboard.
            inputMode="text"
            value={form.value}
            onChange={(event) => onChange({ value: event.target.value })}
          />
        )}
      </Field>
      <Conditions {...props} />
    </div>
  );
}
