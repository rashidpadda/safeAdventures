/** B17: what the bookings screens filter and sort by is stored on the order itself. */
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { customerKey } from '../commerce/customer-key';
import { Order } from '../schemas';
import { Client, TestApp, addDays, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let orders: Model<Order>;

beforeAll(async () => {
  t = await startApp({ PAYMENT_PROVIDER: 'pay_on_arrival' });
  orders = t.app.get(getModelToken(Order.name));
});

afterAll(async () => {
  await t?.close();
});

async function checkOut(email: string, dates: string[]) {
  const browser = new Client(t.base);
  const tour = (await browser.get('/catalog/products/buggy-1000cc-two-seat')).body;
  for (const date of dates) {
    const added = await browser.post('/cart/items', {
      productId: tour.id,
      variantId: tour.variants[0].id,
      date,
      slot: '08:00',
      pax: { adult: 2, child: 0, infant: 0 },
      addons: [],
    });
    expect(added.status).toBe(201);
  }
  const started = await browser.post('/checkout/start', contact(email));
  expect(started.status).toBe(201);
  return orders.findById(started.body.orderId).lean();
}

describe('order facts written at checkout', () => {
  it('stores the first and last trip day, the customer key and nothing refunded', async () => {
    const early = nextWeekday(3);
    const late = nextWeekday(10);

    // Booked in the other order, so the dates are compared and not just taken as given.
    const order = await checkOut('Facts.Guest@Example.test', [late, early]);

    expect(order).toMatchObject({
      firstTripDate: early,
      lastTripDate: late,
      customerKey: customerKey('facts.guest@example.test', 'dev-customer-id-secret'),
      refundedMinor: 0,
    });
    expect(addDays(early, 0) < late).toBe(true);
  });

  it('stores each line as it was priced, adding up to the line total', async () => {
    const order = await checkOut('lines.guest@example.test', [nextWeekday(4)]);

    const [item] = order?.items as {
      lineTotalMinor: number;
      priceLines: { label: string; totalMinor: number }[];
    }[];

    expect(item.priceLines.map((line) => line.label)).toEqual(['Vehicle']);
    expect(item.priceLines.reduce((sum, line) => sum + line.totalMinor, 0)).toBe(
      item.lineTotalMinor,
    );
  });
});
