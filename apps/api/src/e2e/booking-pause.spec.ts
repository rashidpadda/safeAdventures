/** B45b: while bookings are paused, nothing new can be checked out, and the storefront says why. */
import { getModelToken } from '@nestjs/mongoose';
import { defaultBusinessSettings } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { Order, SiteSetting } from '../schemas';
import { Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));
const message = { en: 'Back after the storm', ar: '' };

const setPause = (isPaused: boolean) =>
  model<SiteSetting>(SiteSetting.name).updateOne(
    { key: 'site' },
    {
      $set: {
        business: {
          ...defaultBusinessSettings(),
          licenceNo: 'TEST-LIC-1',
          bookingPause: { isPaused, message },
        },
      },
    },
    { upsert: true },
  );

async function cartWithATour() {
  const guest = new Client(t.base);
  const tour = (await guest.get('/catalog/products/buggy-1000cc-two-seat')).body;
  const added = await guest.post('/cart/items', {
    productId: tour.id,
    variantId: tour.variants[0].id,
    date: nextWeekday(4),
    slot: '08:00',
    pax: { adult: 2, child: 0, infant: 0 },
    addons: [],
  });
  expect(added.status).toBe(201);
  return guest;
}

beforeAll(async () => {
  t = await startApp({ PAYMENT_PROVIDER: 'pay_on_arrival' });
});

afterAll(async () => {
  await t?.close();
});

describe('booking pause', () => {
  it('refuses a checkout with 409, making no order, until bookings are open again', async () => {
    const guest = await cartWithATour();
    await setPause(true);
    const before = await model<Order>(Order.name).countDocuments();

    const refused = await guest.post('/checkout/start', contact('paused@example.test'));

    expect([refused.status, refused.body.code]).toEqual([409, 'BOOKINGS_PAUSED']);
    expect(await model<Order>(Order.name).countDocuments()).toBe(before);
    await setPause(false);
    expect((await guest.post('/checkout/start', contact('paused@example.test'))).status).toBe(201);
  });

  it('gives the storefront the business values and the pause', async () => {
    await setPause(true);

    const shown = await new Client(t.base).get('/site/settings');

    expect(shown.body.business).toMatchObject({ bookingPause: { isPaused: true, message } });
  });

  it('keeps back the legal name and licence number, which no page shows', async () => {
    await setPause(false);

    const shown = await new Client(t.base).get('/site/settings');

    expect(shown.body.business).not.toHaveProperty('legalName');
    expect(shown.body.business).not.toHaveProperty('licenceNo');
    expect(JSON.stringify(shown.body)).not.toContain('TEST-LIC-1');
  });
});
