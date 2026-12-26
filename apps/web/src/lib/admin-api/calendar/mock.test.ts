import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  availabilityMonthSchema,
  closeDaysResponseSchema,
  manifestSchema,
  seatsLeft,
  seatsTaken,
} from '@safeadventures/shared';
import { createTourFixtures } from '../tours/fixtures.ts';
import { createMockCalendarClient } from './mock.ts';

const [first] = createTourFixtures();
assert.ok(first);
const tour = first;
const client = () => createMockCalendarClient({ delayMs: 0, scenario: () => 'normal' });
/** Always ahead: days before today cannot be changed. */
const DATE = `${new Date().getUTCFullYear() + 1}-01-09`;

async function dayOf(api: ReturnType<typeof client>, date = DATE) {
  const result = await api.month({ productId: tour.id, month: date.slice(0, 7) });
  assert.ok(result.ok);
  const day = availabilityMonthSchema.parse(result.data).find((entry) => entry.date === date);
  assert.ok(day);
  return day;
}

test('a month has every day once, and no departure is oversold', async () => {
  const result = await client().month({ productId: tour.id, month: '2027-02' });
  assert.ok(result.ok);
  const days = availabilityMonthSchema.parse(result.data);
  assert.equal(days.length, 28);
  assert.equal(new Set(days.map((day) => day.date)).size, 28);
  for (const slot of days.flatMap((day) => day.slots)) {
    assert.ok(seatsTaken(slot) <= slot.capacity);
  }
});

test('the manifest lists exactly the guests the day counts as booked', async () => {
  const api = client();
  const day = await dayOf(api);
  const result = await api.manifest(DATE);
  assert.ok(result.ok);
  const listed = manifestSchema.parse(result.data).filter((entry) => entry.title === tour.title.en);
  assert.ok(listed.length > 0);
  // Seats count guests; cars count bookings.
  for (const slot of day.slots) {
    const variant = tour.variants.find((entry) => entry.id === slot.variantId);
    const own = listed.filter(
      (entry) => entry.variant === variant?.name.en && entry.slot === slot.slot,
    );
    assert.equal(slot.unit, variant?.kind === 'shared' ? 'seats' : 'vehicles');
    const guests = own.reduce((sum, { pax }) => sum + pax.adult + pax.child, 0);
    assert.equal(slot.booked, slot.unit === 'seats' ? guests : own.length);
  }
});

test('only the departures sent change, and seats are never cut below those taken', async () => {
  const api = client();
  const [first, second] = (await dayOf(api)).slots;
  assert.ok(first && second);
  const key = { variantId: first.variantId, slot: first.slot };
  const tooLow = await api.updateDay(DATE, {
    productId: tour.id,
    slots: [{ ...key, capacity: seatsTaken(first) - 1 }],
  });
  assert.deepEqual(tooLow, { ok: false, error: 'refused', reason: 'below_taken' });
  const saved = await api.updateDay(DATE, {
    productId: tour.id,
    note: 'Leave early.',
    slots: [{ ...key, capacity: first.capacity + 5 }],
  });
  assert.ok(saved.ok);
  const after = await dayOf(api);
  assert.equal(after.note, 'Leave early.');
  assert.equal(after.slots[0]?.capacity, first.capacity + 5);
  const untouched = after.slots[1];
  assert.ok(untouched);
  assert.equal(seatsLeft(untouched), seatsLeft(second));
});

test('a partner hold takes seats and counts against the capacity', async () => {
  const api = client();
  const [first] = (await dayOf(api)).slots;
  assert.ok(first);
  const change = { variantId: first.variantId, slot: first.slot };
  const tooMany = await api.updateDay(DATE, {
    productId: tour.id,
    slots: [{ ...change, partnerHold: first.capacity + 1 }],
  });
  assert.equal(tooMany.ok, false);
});

test('closing days lists the bookings on them and cancels none', async () => {
  const api = client();
  const booked = (await dayOf(api)).slots.reduce((sum, slot) => sum + slot.booked, 0);
  const result = await api.closeDays({
    productId: tour.id,
    from: DATE,
    to: '2027-01-10',
    reason: 'Storm',
  });
  assert.ok(result.ok);
  const closed = closeDaysResponseSchema.parse(result.data);
  assert.equal(closed.closedDays, 2);
  assert.ok(closed.bookings.some((booking) => booking.date === DATE));
  const day = await dayOf(api);
  assert.equal(day.isClosed, true);
  assert.equal(day.reason, 'Storm');
  assert.equal(
    day.slots.reduce((sum, slot) => sum + slot.booked, 0),
    booked,
  );
});

test('a day is opened again and its reason cleared', async () => {
  const api = client();
  await api.closeDays({ from: DATE, to: DATE, reason: 'Storm' });
  const opened = await api.updateDay(DATE, {
    productId: tour.id,
    isClosed: false,
    reason: null,
  });
  assert.ok(opened.ok);
  assert.equal(opened.data.isClosed, false);
  assert.equal(opened.data.reason, undefined);
});

test('a preview lists what closing would affect and closes nothing', async () => {
  const api = client();
  const range = { productId: tour.id, from: DATE, to: DATE };
  const preview = await api.previewClose(range);
  assert.ok(preview.ok);
  assert.ok(preview.data.bookings.length > 0);
  assert.equal((await dayOf(api)).isClosed, false);
  const closed = await api.closeDays({ ...range, reason: 'Storm' });
  assert.ok(closed.ok);
  assert.deepEqual(closed.data, preview.data);
});

test('a day before today is neither changed nor closed (B50c)', async () => {
  const api = client();
  const past = '2020-03-02';
  const refusal = { ok: false, error: 'refused', reason: 'past_date' };
  const range = { productId: tour.id, from: past, to: DATE };

  assert.deepEqual(await api.updateDay(past, { productId: tour.id, note: 'Late' }), refusal);
  assert.deepEqual(await api.previewClose(range), refusal);
  assert.deepEqual(await api.closeDays({ ...range, reason: 'Late' }), refusal);
});

test('infants are counted among the guests of a closing (B50d)', async () => {
  const api = client();
  const listed = await api.manifest(DATE);
  assert.ok(listed.ok);
  const own = manifestSchema.parse(listed.data).filter((entry) => entry.title === tour.title.en);
  assert.ok(own.some((entry) => entry.pax.infant > 0));
  const affected = await api.previewClose({ productId: tour.id, from: DATE, to: DATE });
  assert.ok(affected.ok);
  const sum = (guests: number[]) => guests.reduce((total, count) => total + count, 0);
  assert.equal(
    sum(affected.data.bookings.map((booking) => booking.guests)),
    sum(own.map(({ pax }) => pax.adult + pax.child + pax.infant)),
  );
});
