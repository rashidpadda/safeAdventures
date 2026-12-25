/**
 * B1d: a long-lived database keeps selling dates. A quote or checkout on a later day first brings
 * the inventory up to the horizon, because no timer can be relied on.
 */
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { InventoryHorizonService } from '../commerce/inventory-horizon.service';
import { Inventory } from '../schemas';
import { Client, TestApp, addDays, contact, dubaiToday, startApp } from './harness';

jest.setTimeout(120_000);

const DAY_MS = 24 * 60 * 60 * 1000;
const HORIZON_DAYS = 60;

let t: TestApp;
let horizon: InventoryHorizonService;
let inventory: Model<Inventory>;

beforeAll(async () => {
  t = await startApp({ PAYMENT_PROVIDER: 'pay_on_arrival' });
  horizon = t.app.get(InventoryHorizonService);
  inventory = t.app.get(getModelToken(Inventory.name));
  // Lets the boot fill finish, so the clock is moved only afterwards.
  await horizon.ensureCurrent(new Date(), HORIZON_DAYS);
});

afterAll(async () => {
  jest.useRealTimers();
  await t?.close();
});

afterEach(() => jest.restoreAllMocks());

/** Moves only the date: timers stay real, so the database driver and the server keep running. */
function moveClockOn(days: number) {
  jest.useFakeTimers({
    now: Date.now() + days * DAY_MS,
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
}

async function selectionOn(date: string) {
  const product = (await new Client(t.base).get('/catalog/products/buggy-1000cc-two-seat')).body;
  return {
    productId: product.id,
    variantId: product.variants[0].id,
    date,
    slot: '08:00',
    pax: { adult: 2, child: 0, infant: 0 },
    addons: [],
  };
}

describe('Booking horizon on the request paths', () => {
  it('quotes and checks out a date beyond the seeded window once the clock has moved on', async () => {
    const seededEnd = addDays(dubaiToday(), HORIZON_DAYS - 1);
    moveClockOn(10);
    const item = await selectionOn(addDays(seededEnd, 5));
    const row = { variantId: item.variantId, date: item.date, slot: item.slot };
    expect(await inventory.exists(row)).toBeNull();
    const browser = new Client(t.base);

    const quoted = await browser.post('/pricing/quote', item);

    expect(quoted.body.availability).toMatchObject({ bookable: true });
    expect((await browser.post('/cart/items', item)).status).toBe(201);
    const ensured = jest.spyOn(horizon, 'ensureCurrent');
    const order = await browser.post('/checkout/start', {
      ...contact('horizon@example.com'),
      locale: 'en',
    });
    expect(order.body).toMatchObject({ status: 'confirmed' });
    expect(ensured).toHaveBeenCalledWith(new Date(), HORIZON_DAYS);
    jest.useRealTimers();
  });

  it('answers the quote from what is stored when the fill fails', async () => {
    const ensured = jest
      .spyOn(horizon, 'ensureCurrent')
      .mockRejectedValue(new Error('database away'));

    const quoted = await new Client(t.base).post(
      '/pricing/quote',
      await selectionOn(addDays(dubaiToday(), 7)),
    );

    expect(ensured).toHaveBeenCalled();
    expect(quoted.status).toBe(201);
    expect(quoted.body.availability).toMatchObject({ bookable: true });
  });

  it('lists dates beyond the seeded window once the clock has moved on', async () => {
    const seededEnd = addDays(dubaiToday(), HORIZON_DAYS - 1);
    moveClockOn(20);
    const item = await selectionOn(addDays(seededEnd, 15));
    const row = { variantId: item.variantId, date: item.date, slot: item.slot };
    expect(await inventory.exists(row)).toBeNull();

    const listed = await new Client(t.base).get(
      `/catalog/products/${item.productId}/availability?from=${item.date}&to=${item.date}`,
    );

    expect(JSON.stringify(listed.body)).toContain(item.date);
    jest.useRealTimers();
  });

  it('lists what is stored when the fill fails', async () => {
    jest.spyOn(horizon, 'ensureCurrent').mockRejectedValue(new Error('database away'));
    const item = await selectionOn(addDays(dubaiToday(), 7));

    const listed = await new Client(t.base).get(
      `/catalog/products/${item.productId}/availability?from=${item.date}&to=${item.date}`,
    );

    expect(listed.status).toBe(200);
    expect(JSON.stringify(listed.body)).toContain(item.date);
    expect(horizon.ensureCurrent).toHaveBeenCalled();
  });
});
