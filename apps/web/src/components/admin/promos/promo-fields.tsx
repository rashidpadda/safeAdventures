import type { Product } from '@safeadventures/shared';
import { CheckboxField, Field, Select, TextInput } from '@/components/ui/field';
import type { PromoErrors, PromoForm } from './promo-form';
import { promoStrings as words } from './strings';

export interface PromoFieldsProps {
  form: PromoForm;
  errors: PromoErrors;
  tours: Product[];
  /** Set when the tours could not be read; asks again. */
  onRetryTours?: () => void;
  isStored: boolean;
  onChange: (patch: Partial<PromoForm>) => void;
}

type TextBox = 'value' | 'perGuestLimit' | 'minSpend' | 'usageLimit' | 'minPax';

function Box({ box, props }: { box: TextBox; props: PromoFieldsProps }) {
  return (
    <Field
      id={`promo-${box}`}
      label={words.fields[box]}
      hint={box === 'perGuestLimit' ? words.hints.perGuestLimit : undefined}
      error={props.errors[box]}
    >
      {(field) => (
        <TextInput
          {...field}
          inputMode="decimal"
          value={props.form[box]}
          onChange={(event) => props.onChange({ [box]: event.target.value })}
        />
      )}
    </Field>
  );
}

function ToursField({ form, errors, tours, onRetryTours, onChange }: PromoFieldsProps) {
  return (
    <fieldset
      className="min-w-0 sm:col-span-2 xl:col-span-1"
      aria-describedby={errors.tours ? 'promo-tours-error' : undefined}
    >
      <legend className="sr-only">{words.fields.tours}</legend>
      <CheckboxField
        id="promo-all-tours"
        label={words.fields.allTours}
        checked={form.isEveryTour}
        onChange={(event) => onChange({ isEveryTour: event.target.checked })}
      />
      {form.isEveryTour ? null : (
        <div className="max-h-48 overflow-y-auto">
          {tours.map((tour, index) => (
            <CheckboxField
              key={tour.slug}
              id={`promo-tour-${tour.slug}`}
              label={tour.title.en}
              aria-invalid={index === 0 && errors.tours ? true : undefined}
              checked={form.productSlugs.includes(tour.slug)}
              onChange={(event) =>
                onChange({
                  productSlugs: event.target.checked
                    ? [...form.productSlugs, tour.slug]
                    : form.productSlugs.filter((slug) => slug !== tour.slug),
                })
              }
            />
          ))}
        </div>
      )}
      {!form.isEveryTour && onRetryTours ? (
        <p role="alert" className="text-[13px] font-medium text-danger">
          {words.toursFailed}{' '}
          <button type="button" className="min-h-11 font-bold underline" onClick={onRetryTours}>
            {words.retry}
          </button>
        </p>
      ) : null}
      {errors.tours ? (
        <p id="promo-tours-error" role="alert" className="text-[13px] font-medium text-danger">
          {errors.tours}
        </p>
      ) : null}
    </fieldset>
  );
}

export function PromoFields(props: PromoFieldsProps) {
  const { form, errors, isStored, onChange } = props;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
      <Field id="promo-code" label={words.fields.code} hint={words.hints.code} error={errors.code}>
        {(field) => (
          <TextInput
            {...field}
            maxLength={40}
            readOnly={isStored}
            value={form.code}
            onChange={(event) => onChange({ code: event.target.value.toUpperCase() })}
          />
        )}
      </Field>
      <Field id="promo-type" label={words.fields.type}>
        {(field) => (
          <Select
            {...field}
            value={form.type}
            onChange={(event) =>
              onChange({
                type: event.target.value === 'percent' ? 'percent' : 'fixed',
                value: '',
              })
            }
          >
            <option value="fixed">{words.types.fixed}</option>
            <option value="percent">{words.types.percent}</option>
          </Select>
        )}
      </Field>
      <Box box="value" props={props} />
      <Box box="usageLimit" props={props} />
      <Box box="perGuestLimit" props={props} />
      <Box box="minPax" props={props} />
      <Box box="minSpend" props={props} />
      {(['validFrom', 'validTo'] as const).map((key) => (
        <Field key={key} id={`promo-${key}`} label={words.fields[key]} error={errors[key]}>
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
      <CheckboxField
        id="promo-first"
        label={words.fields.isFirstBookingOnly}
        checked={form.isFirstBookingOnly}
        onChange={(event) => onChange({ isFirstBookingOnly: event.target.checked })}
      />
      <ToursField {...props} />
    </div>
  );
}
