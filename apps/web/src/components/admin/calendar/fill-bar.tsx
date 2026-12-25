import { seatsTaken, type AvailabilityDay } from '@safeadventures/shared';
import { calendarStrings as words } from './strings';

/** How full one departure is: booked, held and partner seats or cars of its capacity. */
export function FillBar({ slot, name }: { slot: AvailabilityDay['slots'][number]; name: string }) {
  const taken = Math.min(seatsTaken(slot), slot.capacity);
  const share = slot.capacity === 0 ? 0 : (taken / slot.capacity) * 100;
  return (
    <div
      role="meter"
      aria-label={words.fill(name)}
      aria-valuemin={0}
      aria-valuemax={slot.capacity}
      aria-valuenow={taken}
      className="h-2 overflow-hidden rounded-full bg-line"
    >
      <div className="h-full bg-terracotta" style={{ width: `${share}%` }} />
    </div>
  );
}
