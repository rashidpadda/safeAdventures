import { newTourStrings as words } from './strings';
import { TourSelectField, TourTextField, type NewTourFieldsProps } from './tour-field';

/** Where guests meet, how long it lasts, and what happens when they cancel. */
export function VisitFields(props: NewTourFieldsProps) {
  const kind = props.form.cancellationKind;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TourTextField {...props} name="meetingText" maxLength={300} className="sm:col-span-2" />
      <TourTextField {...props} name="latitude" inputMode="decimal" />
      <TourTextField {...props} name="longitude" inputMode="decimal" />
      <TourTextField {...props} name="durationMinutes" inputMode="numeric" />
      <TourSelectField {...props} name="confirmationType">
        {Object.entries(words.confirmations).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </TourSelectField>
      <TourSelectField {...props} name="cancellationKind">
        {Object.entries(words.cancellations).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </TourSelectField>
      {kind === 'non_refundable' ? null : (
        <TourTextField {...props} name="cancellationHours" inputMode="numeric" />
      )}
      {kind === 'partial' ? (
        <TourTextField {...props} name="cancellationPercent" inputMode="numeric" />
      ) : null}
    </div>
  );
}
