/** Made-up bookings for the sample tours: the same date and time always gives the same ones. */
import type { Manifest, Product } from '@safeadventures/shared';

export interface SampleDeparture {
  variantId: string;
  variant: string;
  slot: string;
  capacity: number;
  partnerHold: number;
  bookings: Manifest;
  /** Guests in `bookings`. */
  booked: number;
}

/** A small stable number from a text. */
function seed(text: string): number {
  let value = 7;
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) % 100003;
  return value;
}

function bookingsFor(tour: Product, variant: string, date: string, slot: string, seats: number) {
  const bookings: Manifest = [];
  let left = seats;
  for (let number = 1; left > 0; number += 1) {
    const party = Math.min(1 + (seed(`${date}${slot}${number}`) % 4), left);
    const id = seed(`${tour.id}${variant}${date}${slot}${number}`);
    bookings.push({
      orderId: id.toString(16).padStart(24, '0'),
      reference: `SA-TEST${String(id).padStart(5, '0')}`,
      guestName: `Test Guest ${String(number).padStart(2, '0')}`,
      phone: '+000000000000',
      title: tour.title.en,
      variant,
      slot,
      pax: { adult: party, child: 0, infant: 0 },
      pickup: 'Test Hotel',
    });
    left -= party;
  }
  return bookings;
}

export function departuresOf(tour: Product, date: string): SampleDeparture[] {
  return tour.variants
    .filter((variant) => variant.isActive)
    .flatMap((variant, position) =>
      variant.slots.map((slot) => {
        const partnerHold = position === 0 && variant.capacity >= 10 ? 4 : 0;
        const room = variant.capacity - partnerHold;
        const booked = seed(`${tour.id}${variant.id}${date}${slot}`) % (room + 1);
        const bookings = bookingsFor(tour, variant.name.en, date, slot, booked);
        const { capacity, id: variantId } = variant;
        return {
          variantId,
          variant: variant.name.en,
          slot,
          capacity,
          partnerHold,
          bookings,
          booked,
        };
      }),
    );
}

/** Every date of a range, both ends included. */
export function datesBetween(from: string, to: string): string[] {
  const dates: string[] = [];
  const day = new Date(`${from}T00:00:00Z`);
  while (day.toISOString().slice(0, 10) <= to) {
    dates.push(day.toISOString().slice(0, 10));
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return dates;
}

export function datesOfMonth(month: string): string[] {
  const [year = 0, number = 1] = month.split('-').map(Number);
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return datesBetween(`${month}-01`, `${month}-${last}`);
}
