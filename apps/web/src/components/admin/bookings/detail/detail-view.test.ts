import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOrderFixtures } from '../../../../lib/admin-api/orders/fixtures.ts';
import { activityOf, contactLinks, guestCountOf, priceLineLabel } from './detail-view.ts';

const [first] = createOrderFixtures(new Date('2027-01-10T08:00:00Z'));
assert.ok(first);

test('guests are counted over every trip of the booking', () => {
  const pax = { adult: 2, child: 1, infant: 1 };
  const trip = first.items[0];
  assert.ok(trip);
  assert.equal(
    guestCountOf({
      items: [
        { ...trip, pax },
        { ...trip, pax },
      ],
    }),
    4,
  );
});

test('notes and changes are one list, newest first', () => {
  const activity = activityOf({
    notes: [{ createdAt: '2027-01-02T10:00:00.000Z', text: 'Called', author: 'a@example.test' }],
    history: [
      { createdAt: '2027-01-03T10:00:00.000Z', actorName: 'Test Staff', action: 'order.cancel' },
      { createdAt: '2027-01-01T10:00:00.000Z', actorName: 'Test Staff', action: 'order.mystery' },
    ],
  });
  assert.deepEqual(
    activity.map((entry) => [entry.title, entry.by]),
    [
      ['Booking cancelled', 'Test Staff'],
      ['Note', 'a@example.test'],
      ['order.mystery', 'Test Staff'],
    ],
  );
  assert.equal(activity[1]?.text, 'Called');
});

test('contact links carry only digits to WhatsApp', () => {
  assert.deepEqual(contactLinks({ phone: '+971 50-000 0000', email: 'a@example.test' }), {
    whatsapp: 'https://wa.me/971500000000',
    call: 'tel:+971500000000',
    email: 'mailto:a@example.test',
  });
});

test('price lines read as people, and other labels stay as they are', () => {
  assert.equal(priceLineLabel(2, 'Adult'), '2 adults');
  assert.equal(priceLineLabel(1, 'Child'), '1 child');
  assert.equal(priceLineLabel(3, 'Child'), '3 children');
  assert.equal(priceLineLabel(1, 'Test quad bike'), '1 Test quad bike');
});
