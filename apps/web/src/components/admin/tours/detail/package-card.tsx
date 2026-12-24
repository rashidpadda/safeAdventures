import { VARIANT_KINDS, type Product } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { CheckboxField, Field, Select, TextInput } from '@/components/ui/field';
import { priceBoxesOf, type PackageField } from '../draft/package-form';
import { packageStrings as words } from '../draft/package-strings';
import type { PackageDrafts } from '../draft/use-package-drafts';

const NUMBERS = ['minPax', 'maxPax', 'capacity', 'cutoffMinutes'] as const;
const SWITCHES = ['allowChild', 'allowInfant', 'isActive'] as const;

export function PackageCard({
  variant,
  drafts,
  mayPrice,
}: {
  variant: Product['variants'][number];
  drafts: PackageDrafts;
  mayPrice: boolean;
}) {
  const form = drafts.formFor(variant);
  const errors = drafts.errors[variant.id] ?? {};
  const id = (field: PackageField | string) => `package-${variant.id}-${field}`;
  const edit = (patch: Partial<typeof form>) => drafts.edit(variant, patch);

  return (
    <Card title={variant.name.en}>
      {drafts.unsavedIds.includes(variant.id) ? (
        <p role="alert" className="mb-3 text-sm font-medium text-danger">
          {words.notSaved}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={id('name')} label={words.fields.name} error={errors.name}>
          {(field) => (
            <TextInput
              {...field}
              maxLength={120}
              value={form.name}
              onChange={(event) => edit({ name: event.target.value })}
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
                if (kind) edit({ kind });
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
                onChange={(event) => edit({ [key]: event.target.value })}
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
              onChange={(event) => edit({ slots: event.target.value })}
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
                      edit({ prices: { ...form.prices, [paxType]: event.target.value } })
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
          {SWITCHES.map((key) => (
            <CheckboxField
              key={key}
              id={id(key)}
              label={words.fields[key]}
              checked={form[key]}
              onChange={(event) => edit({ [key]: event.target.checked })}
            />
          ))}
        </div>
      </div>
    </Card>
  );
}
