import { Card } from '@/components/admin/ui/card';
import { CheckboxField, Field, TextArea, TextInput } from '@/components/ui/field';
import { draftStrings } from '../draft/strings';
import type { TourDraft } from '../draft/use-tour-draft';
import { boxValue, typedNumber } from './number-input';
import { tourDetailStrings as words } from './strings';

/** The English texts and basic facts. Arabic has its own tab. */
export function DetailsTab({ draft }: { draft: TourDraft }) {
  const { values, errors, edit, isBusy } = draft;
  const names = draftStrings.fields;
  const minutes = values.durationMinutes;
  return (
    <Card title={words.details}>
      <fieldset disabled={isBusy} className="space-y-4">
        <Field id="tour-title" label={names.title} error={errors.title}>
          {(field) => (
            <TextInput
              {...field}
              maxLength={200}
              value={values.title.en}
              onChange={(event) => edit('title', { ...values.title, en: event.target.value })}
            />
          )}
        </Field>
        <Field id="tour-summary" label={names.summary} error={errors.summary}>
          {(field) => (
            <TextArea
              {...field}
              maxLength={600}
              value={values.summary.en}
              onChange={(event) => edit('summary', { ...values.summary, en: event.target.value })}
            />
          )}
        </Field>
        <Field id="tour-description" label={names.description} error={errors.description}>
          {(field) => (
            <TextArea
              {...field}
              maxLength={4000}
              className="min-h-40"
              value={values.description.en}
              onChange={(event) =>
                edit('description', { ...values.description, en: event.target.value })
              }
            />
          )}
        </Field>
        <Field id="tour-duration" label={words.duration} error={errors.durationMinutes}>
          {(field) => (
            <TextInput
              {...field}
              type="number"
              inputMode="numeric"
              value={Number.isNaN(minutes) ? '' : minutes}
              onChange={(event) =>
                edit(
                  'durationMinutes',
                  event.target.value ? Number(event.target.value) : Number.NaN,
                )
              }
            />
          )}
        </Field>
        <Field id="tour-order" label={names.order} hint={words.orderHint} error={errors.order}>
          {(field) => (
            <TextInput
              {...field}
              type="number"
              inputMode="numeric"
              value={boxValue(values.order)}
              onChange={(event) => edit('order', typedNumber(event.target.value))}
            />
          )}
        </Field>
        <CheckboxField
          id="tour-featured"
          label={words.featured}
          checked={values.featured}
          onChange={(event) => edit('featured', event.target.checked)}
        />
      </fieldset>
    </Card>
  );
}
