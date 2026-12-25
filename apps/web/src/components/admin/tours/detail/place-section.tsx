import { PRODUCT_BADGES } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { CheckboxField, Field, TextInput } from '@/components/ui/field';
import type { TourDraft } from '../draft/use-tour-draft';
import { boxValue, typedNumber } from './number-input';
import { tourDetailStrings as words } from './strings';

/** Where guests meet, and the labels shown on the tour's card. */
export function PlaceSection({ draft }: { draft: TourDraft }) {
  const { values, errors, edit, isBusy } = draft;
  const point = values.meetingPoint;
  return (
    <Card title={words.place}>
      <fieldset disabled={isBusy} className="grid gap-4 sm:grid-cols-2">
        <Field
          id="tour-meeting"
          label={words.placeName}
          error={errors.meetingPoint}
          className="sm:col-span-2"
        >
          {(field) => (
            <TextInput
              {...field}
              maxLength={300}
              value={point.text.en}
              onChange={(event) =>
                edit('meetingPoint', {
                  ...point,
                  text: { ...point.text, en: event.target.value },
                })
              }
            />
          )}
        </Field>
        {(['lat', 'lng'] as const).map((key) => (
          <Field
            key={key}
            id={`tour-${key}`}
            label={words[key === 'lat' ? 'latitude' : 'longitude']}
          >
            {(field) => (
              <TextInput
                {...field}
                type="number"
                step="any"
                value={boxValue(point[key])}
                onChange={(event) =>
                  edit('meetingPoint', { ...point, [key]: typedNumber(event.target.value) })
                }
              />
            )}
          </Field>
        ))}
        <div className="flex flex-wrap gap-x-6 sm:col-span-2">
          {PRODUCT_BADGES.map((badge) => (
            <CheckboxField
              key={badge}
              id={`tour-badge-${badge}`}
              label={words.badgeNames[badge]}
              checked={values.badges.includes(badge)}
              onChange={(event) =>
                edit(
                  'badges',
                  PRODUCT_BADGES.filter((entry) =>
                    entry === badge ? event.target.checked : values.badges.includes(entry),
                  ),
                )
              }
            />
          ))}
        </div>
      </fieldset>
    </Card>
  );
}
