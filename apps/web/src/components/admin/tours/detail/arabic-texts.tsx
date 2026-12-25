import { Card } from '@/components/admin/ui/card';
import { draftStrings } from '../draft/strings';
import type { TourDraft } from '../draft/use-tour-draft';
import { ArabicPair } from './arabic-pair';
import { tourDetailStrings as words } from './strings';

/** The single texts of a tour, in Arabic. */
export function ArabicTexts({ draft }: { draft: TourDraft }) {
  const { values, errors, edit, isBusy } = draft;
  const names = draftStrings.fields;
  const { meetingPoint: point, cancellation: policy, vehicle } = values;
  return (
    <Card title={words.arabic.texts}>
      <fieldset disabled={isBusy} className="min-w-0 space-y-4">
        {(
          [
            ['title', 200],
            ['summary', 600],
            ['description', 4000],
          ] as const
        ).map(([field, maxLength]) => (
          <ArabicPair
            key={field}
            name={names[field]}
            english={values[field].en}
            arabic={values[field].ar}
            error={errors[field]}
            maxLength={maxLength}
            onChange={(ar) => edit(field, { ...values[field], ar })}
          />
        ))}
        <ArabicPair
          name={names.meetingPoint}
          english={point.text.en}
          arabic={point.text.ar}
          error={errors.meetingPoint}
          maxLength={300}
          onChange={(ar) => edit('meetingPoint', { ...point, text: { ...point.text, ar } })}
        />
        <ArabicPair
          name={words.policyText}
          english={policy.summary.en}
          arabic={policy.summary.ar}
          error={errors.cancellation}
          maxLength={300}
          onChange={(ar) => edit('cancellation', { ...policy, summary: { ...policy.summary, ar } })}
        />
        {vehicle
          ? (
              [
                ['model', words.arabic.vehicleModel, 120],
                ['className', words.arabic.vehicleClass, 80],
              ] as const
            ).map(([key, name, maxLength]) => (
              <ArabicPair
                key={key}
                name={name}
                english={vehicle[key].en}
                arabic={vehicle[key].ar}
                error={errors.vehicle}
                maxLength={maxLength}
                onChange={(ar) => edit('vehicle', { ...vehicle, [key]: { ...vehicle[key], ar } })}
              />
            ))
          : null}
      </fieldset>
    </Card>
  );
}
