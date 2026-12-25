import assert from 'node:assert/strict';
import { test } from 'node:test';
import { csvOf } from './csv';
import { ordersCsv } from './order-csv';
import type { OrderListItem } from './order-list';

test('every cell is quoted, amounts are numbers, and Excel reads Arabic', () => {
  const csv = csvOf(['Name', 'AED'], [['ضيف "A"', { amountMinor: -1250 }]]);

  assert.equal(csv, '\uFEFF"Name","AED"\r\n"ضيف ""A""","-12.50"\r\n');
});

test('a cell a spreadsheet would run is made text; a phone number is left alone', () => {
  const bare = ['=1+1', '+SUM(A1)', '-2', '@cmd', '\t=1', '\r=1'];
  // Spreadsheets skip the space in front, so it must not hide the formula from us.
  const padded = ['\n=1', ' =1', '\r\n+SUM(A1)', '  -2', '\u00a0@cmd', '\n\n=1'];
  for (const formula of [...bare, ...padded]) {
    assert.ok(csvOf([formula], []).includes(`"'${formula}"`), JSON.stringify(formula));
  }
  assert.ok(csvOf(['+971 50 000 0000'], []).includes('"+971 50 000 0000"'));
});

test('an order is one line with its people counted once and its trips listed', () => {
  const row = {
    reference: 'SA-10001',
    bookedAt: '2027-01-05T10:00:00.000Z',
    guestName: '=HYPERLINK("x")',
    pax: { adult: 2, child: 1, infant: 0 },
    items: [
      { title: 'Dune drive', variant: 'v', date: '2027-03-02', slot: '08:00' },
      { title: 'Balloon', variant: 'v', date: '2027-03-03', slot: '05:00' },
    ],
    pickup: 'Marina',
    totalMinor: 89900,
    status: 'confirmed',
  } as OrderListItem;

  const [header, line] = ordersCsv([row]).slice(1).split('\r\n');

  assert.equal(
    header,
    '"Reference","Booked","Guest","Guests","Trips","Pickup","Total AED","Status"',
  );
  assert.equal(
    line,
    '"SA-10001","2027-01-05T10:00:00.000Z","\'=HYPERLINK(""x"")","3",' +
      '"Dune drive 2027-03-02 08:00; Balloon 2027-03-03 05:00","Marina","899.00","confirmed"',
  );
});
