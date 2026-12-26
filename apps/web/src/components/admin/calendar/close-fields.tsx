import { Field, Select, TextInput } from '@/components/ui/field';
import { calendarStrings as words } from './strings';

export interface CloseForm {
  from: string;
  to: string;
  reason: string;
  isEveryTour: boolean;
}
export type CloseBox = 'from' | 'to' | 'reason';

const BOXES = ['from', 'to', 'reason'] as const;

function errorOf(box: CloseBox, wrong: readonly string[]) {
  if (box === 'to' && wrong.includes('tooLong')) return words.tooLong;
  if (box === 'from' && wrong.includes('past')) return words.pastClose;
  return wrong.includes(box) ? words.closeErrors[box] : undefined;
}

export function CloseFields({
  form,
  wrong,
  tourName,
  today,
  onChange,
}: {
  form: CloseForm;
  today: string;
  wrong: readonly string[];
  tourName: string;
  onChange: (patch: Partial<CloseForm>) => void;
}) {
  return (
    <div className="space-y-4">
      {BOXES.map((key) => (
        <Field key={key} id={`close-${key}`} label={words[key]} error={errorOf(key, wrong)}>
          {(field) => (
            <TextInput
              {...field}
              type={key === 'reason' ? 'text' : 'date'}
              min={key === 'reason' ? undefined : today}
              maxLength={200}
              value={form[key]}
              onChange={(event) => onChange({ [key]: event.target.value })}
            />
          )}
        </Field>
      ))}
      <Field id="close-scope" label={words.scope}>
        {(field) => (
          <Select
            {...field}
            value={form.isEveryTour ? 'all' : 'one'}
            onChange={(event) => onChange({ isEveryTour: event.target.value === 'all' })}
          >
            <option value="one">{words.thisTour(tourName)}</option>
            <option value="all">{words.allTours}</option>
          </Select>
        )}
      </Field>
    </div>
  );
}
