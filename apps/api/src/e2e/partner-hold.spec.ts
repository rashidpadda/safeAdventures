/** B47: seats kept for partners are never sold online. */
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { TransactionRunner } from '../admin/platform/transaction-runner';
import { OrderStateRepository } from '../commerce/order-state.repository';
import { Inventory } from '../schemas';
import { Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

const SLOT = '08:00';
const DAY = nextWeekday(2);

let t: TestApp;
const rows = () => t.app.get<Model<Inventory>>(getModelToken(Inventory.name));

beforeAll(async () => {
  t = await startApp({ PAYMENT_PROVIDER: 'pay_on_arrival' });
});

afterAll(async () => {
  await t?.close();
});

/** A buggy departure with `left` vehicles free of partners, and a shopper asking for one. */
async function departure(left: number) {
  const guest = new Client(t.base);
  const tour = (await guest.get('/catalog/products/buggy-1000cc-two-seat')).body;
  const where = { variantId: tour.variants[0].id as string, date: DAY, slot: SLOT };
  const keepBack = async (spare: number) => {
    const row = await rows().findOne(where).lean();
    await rows().updateOne(where, {
      $set: { booked: 0, held: 0, partnerHold: row!.capacity - spare },
    });
  };
  await keepBack(left);
  const selection = {
    productId: tour.id,
    variantId: where.variantId,
    date: DAY,
    slot: SLOT,
    pax: { adult: 2, child: 0, infant: 0 },
    addons: [],
  };
  return { guest, tour, where, selection, keepBack };
}

describe('partner hold', () => {
  it('is taken off what the storefront shows, quotes and adds to a cart', async () => {
    const { guest, tour, where, selection } = await departure(0);

    const listed = await guest.get(
      `/catalog/products/${tour.id}/availability?from=${DAY}&to=${DAY}`,
    );
    const quoted = await guest.post('/pricing/quote', selection);
    const added = await guest.post('/cart/items', selection);

    const slot = listed.body.variants
      .find((entry: { variantId: string }) => entry.variantId === where.variantId)
      .days[0].slots.find((entry: { time: string }) => entry.time === SLOT);
    expect(slot).toMatchObject({ remaining: 0, bookable: false });
    expect(quoted.body.availability.bookable).toBe(false);
    expect(added.status).toBe(409);
  });

  it('refuses a checkout when partners took the seats after the cart was filled', async () => {
    const { guest, selection, keepBack, where } = await departure(1);
    expect((await guest.post('/cart/items', selection)).status).toBe(201);
    await keepBack(0);

    const reply = await guest.post('/checkout/start', contact('partner@example.test'));

    expect(reply.status).toBe(409);
    expect((await rows().findOne(where).lean())?.held).toBe(0);
  });

  it('is respected when seats are taken for a payment without a hold', async () => {
    const { tour, where, keepBack } = await departure(0);
    const state = t.app.get(OrderStateRepository);
    const take = () =>
      t.app
        .get(TransactionRunner)
        .run((session) =>
          state.takeSeats(
            '000000000000000000000000',
            [{ ...where, productId: tour.id, seatQty: 1 }],
            session,
          ),
        );

    expect(await take()).toBe(false);
    await keepBack(1);
    expect(await take()).toBe(true);
  });
});
