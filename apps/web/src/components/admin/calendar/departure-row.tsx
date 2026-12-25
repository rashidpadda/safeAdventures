import type { AvailabilityDay } from '@safeadventures/shared';
import { Field, TextInput } from '@/components/ui/field';
import { SEAT_BOXES, departureKey } from './day-change';
import { FillBar } from './fill-bar';
import { calendarStrings as words } from './strings';
import type { DayDraft } from './use-day-draft';

export function DepartureRow({
  slot,
  name,
  draft,
}: {
  slot: AvailabilityDay['slots'][number];
  /** Time and package. */
  name: string;
  draft: DayDraft;
}) {
  return (
    <li className="space-y-2 rounded-xl border border-line p-3">
      <p className="font-bold [overflow-wrap:anywhere]">{name}</p>
      <p className="text-sm text-ink-muted">
        {words.booked(slot.booked, slot.capacity, slot.unit)}
        {slot.held ? `, ${words.held(slot.held)}` : ''}
      </p>
      <FillBar slot={slot} name={name} />
      <div className="grid grid-cols-2 gap-3">
        {SEAT_BOXES.map((box) => (
          <Field
            key={box}
            id={`day-${departureKey(slot)}-${box}`}
            label={box === 'capacity' ? words.capacity : words.hold}
          >
            {(field) => (
              <TextInput
                {...field}
                aria-label={(box === 'capacity' ? words.capacityOf : words.holdOf)(name)}
                aria-invalid={draft.isWrong(slot, box) ? true : undefined}
                inputMode="numeric"
                value={draft.boxOf(slot, box)}
                onChange={(event) => draft.setBox(slot, box, event.target.value)}
              />
            )}
          </Field>
        ))}
      </div>
    </li>
  );
}
