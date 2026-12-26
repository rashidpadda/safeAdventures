/** B49e (ADR 12): nothing sells on a closed day. */
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { TransactionRunner } from '../admin/platform/transaction-runner';
import { OrderStateRepository } from '../commerce/order-state.repository';
import { Closure, Hold, Inventory } from '../schemas';
import { Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

const SLOT = '08:00';
const DAY = nextWeekday(2);

let t: TestApp;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));

beforeAll(async () => {
  t = await startApp({ PAYMENT_PROVIDER: 'pay_on_arrival' });
});

afterAll(async () => {
  await t?.close();
});

beforeEach(async () => {
  await model<Closure>(Closure.name).deleteMany();
});

async function shopper() {
  const guest = new Client(t.base);
  const tour = (await guest.get('/catalog/products/buggy-1000cc-two-seat')).body;
  const variantId = tour.variants[0].id as string;
  const selection = {
    productId: tour.id as string,
    variantId,
    date: DAY,
    slot: SLOT,
    pax: { adult: 2, child: 0, infant: 0 },
    addons: [],
  };
  return { guest, selection, where: { variantId, date: DAY, slot: SLOT } };
}
const closeFor = (productId: string | null) =>
  model<Closure>(Closure.name).create({ productId, date: DAY, isClosed: true, reason: 'Storm' });

describe('a closed day', () => {
  it.each(['its own record', 'the all-tours record'])(
    'is not sold on the list, the quote or the cart, by %s',
    async (kind) => {
      const { guest, selection, where } = await shopper();
      await closeFor(kind === 'its own record' ? selection.productId : null);

      const listed = await guest.get(
        `/catalog/products/${selection.productId}/availability?from=${DAY}&to=${DAY}`,
      );
      const quoted = await guest.post('/pricing/quote', selection);
      const added = await guest.post('/cart/items', selection);

      const slot = listed.body.variants
        .find((entry: { variantId: string }) => entry.variantId === where.variantId)
        .days[0].slots.find((entry: { time: string }) => entry.time === SLOT);
      expect(slot).toMatchObject({ bookable: false, remaining: 0, reason: 'BLOCKED' });
      expect(quoted.body.availability).toMatchObject({ bookable: false, reason: 'BLOCKED' });
      expect(added.status).toBe(409);
    },
  );

  it('refuses the checkout of a cart filled before the close, holding nothing', async () => {
    const { guest, selection, where } = await shopper();
    expect((await guest.post('/cart/items', selection)).status).toBe(201);
    await closeFor(selection.productId);

    const reply = await guest.post('/checkout/start', contact('closed@example.test'));

    expect(reply.status).toBe(409);
    const row = await model<Inventory>(Inventory.name).findOne(where).lean();
    expect(row?.held).toBe(0);
  });

  it('gives no seats to a late payment, but keeps a hold taken before the close', async () => {
    const { selection, where } = await shopper();
    const orderId = '000000000000000000000000';
    const state = t.app.get(OrderStateRepository);
    const take = () =>
      t.app
        .get(TransactionRunner)
        .run((session) =>
          state.takeSeats(
            orderId,
            [{ ...where, productId: selection.productId, seatQty: 1 }],
            session,
          ),
        );
    await closeFor(selection.productId);

    expect(await take()).toBe(false);
    await model<Hold>(Hold.name).create({
      ...where,
      orderId,
      cartId: 'c',
      qty: 1,
      expiresAt: new Date(Date.now() + 60_000),
    });
    expect(await take()).toBe(true);
  });
});
