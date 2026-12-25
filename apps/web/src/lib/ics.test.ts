import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildIcs, escapeIcsText, foldIcsLine, icsLocal } from './ics.ts';

const now = new Date('2026-12-17T10:00:00Z');
const trips = [
  {
    id: 'a',
    title: 'Evening Safari',
    date: '2027-01-09',
    time: '14:30',
    description: '2 adults, 1 child',
  },
  {
    id: 'b',
    title: 'Camp; Evening, with BBQ',
    date: '2027-01-10',
    time: '09:00',
    location: 'JW Marriott, Business Bay',
  },
];

test('a valid calendar with one event per trip and the Dubai time zone', () => {
  const ics = buildIcs({ reference: 'SA-48217', trips, now });
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 2);
  assert.equal((ics.match(/END:VEVENT/g) ?? []).length, 2);
  assert.ok(ics.includes('TZID:Asia/Dubai'));
  assert.ok(ics.includes('DTSTART;TZID=Asia/Dubai:20270109T143000'));
  assert.ok(ics.includes('DTSTART;TZID=Asia/Dubai:20270110T090000'));
  assert.ok(ics.includes('DTSTAMP:20261217T100000Z'));
});

test('every line ends with CRLF and none is longer than 75 octets', () => {
  const ics = buildIcs({
    reference: 'SA-1',
    trips: [{ id: 'x', title: 'é'.repeat(80), date: '2027-01-09', time: '14:30' }],
    now,
  });
  assert.ok(!/[^\r]\n/.test(ics));
  for (const line of ics.split('\r\n'))
    assert.ok(new TextEncoder().encode(line).length <= 75, line);
});

test('text is escaped: commas, semicolons, backslashes and line breaks', () => {
  assert.equal(escapeIcsText('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne');
  const ics = buildIcs({ reference: 'SA-1', trips, now });
  assert.ok(ics.includes('SUMMARY:Camp\\; Evening\\, with BBQ'));
  assert.ok(ics.includes('LOCATION:JW Marriott\\, Business Bay'));
  assert.ok(ics.includes('DESCRIPTION:Booking SA-1\\n2 adults\\, 1 child'));
});

test('uids are stable per trip and the reference is in the description', () => {
  const ics = buildIcs({ reference: 'SA-48217', trips, now });
  assert.ok(ics.includes('UID:SA-48217-a@safeadventures'));
  assert.ok(ics.includes('UID:SA-48217-b@safeadventures'));
});

test('trips with an unusable date or time are skipped', () => {
  const ics = buildIcs({
    reference: 'SA-1',
    trips: [
      { id: 'a', title: 'ok', date: '2027-01-09', time: '14:30' },
      { id: 'b', title: 'bad', date: 'tomorrow', time: '14:30' },
      { id: 'c', title: 'bad', date: '2027-01-09', time: '2pm' },
    ],
    now,
  });
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 1);
  assert.equal(icsLocal('2027-01-09', '2pm'), null);
  assert.equal(icsLocal('2027-01-09', '14:30'), '20270109T143000');
});

test('folding keeps multi-byte characters whole', () => {
  const folded = foldIcsLine('SUMMARY:' + 'ا'.repeat(60));
  for (const part of folded.split('\r\n')) assert.ok(new TextEncoder().encode(part).length <= 75);
  assert.equal(folded.replace(/\r\n /g, ''), 'SUMMARY:' + 'ا'.repeat(60));
});

test('no trips still gives a valid empty calendar', () => {
  const ics = buildIcs({ reference: 'SA-1', trips: [], now });
  assert.ok(ics.includes('END:VCALENDAR'));
  assert.ok(!ics.includes('BEGIN:VEVENT'));
});
