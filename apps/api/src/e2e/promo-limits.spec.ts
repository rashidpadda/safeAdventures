/** B52a (D5): a use of a code is reserved at checkout, and given back when the order dies. */
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { OrderStateRepository } from '../commerce/order-state.repository';
import { Hold, Inventory, Order, Promo } from '../schemas';
import { Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(180_000);

let t: TestApp;
let codes = 0;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));
const promos = () => model<Promo>(Promo.name);

beforeAll(async () => {
  t = await startApp();
});

afterAll(async () => {
  await t?.close();
});

// Every test books the same departure: empty it in between.
beforeEach(async () => {
  await model<Hold>(Hold.name).deleteMany();
  await model<Inventory>(Inventory.name).updateMany({}, { booked: 0, held: 0 });
});

async function promo(fields: object = {}) {
  const code = `TEST${(codes += 1)}`;
  await promos().create({ code, type: 'percent', value: 10, usageLimit: 10, ...fields });
  return code;
}
const usedOf = async (code: string) => (await promos().findOne({ code }).lean())!.usedCount;

/** A shopper with one buggy (or the named tour) in the cart and the code applied. */
async function shopper(code: string, slug = 'buggy-1000cc-two-seat') {
  const guest = new Client(t.base);
  const tour = (await guest.get(`/catalog/products/${slug}`)).body;
  const variant = tour.variants[0];
  const added = await guest.post('/cart/items', {
    productId: tour.id,
    variantId: variant.id,
    date: nextWeekday(2),
    slot: variant.slots[0],
    pax: { adult: 2, child: 0, infant: 0 },
    addons: [],
  });
  expect(added.status).toBe(201);
  expect((await guest.post('/cart/promo', { code })).status).toBe(201);
  const checkout = (email: string) => guest.post('/checkout/start', contact(email));
  return { guest, checkout };
}
const pay = (order: { body: { payment: { id: string } } }) =>
  new Client(t.base).post('/payments/dev/confirm', { paymentId: order.body.payment.id });
const expireHolds = async () => {
  await model<Hold>(Hold.name).updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
  const state = t.app.get(OrderStateRepository);
  while (await state.expireOneHold());
};

describe('a promo use', () => {
  it('is reserved at checkout, so parallel checkouts cannot pass the limit', async () => {
    const code = await promo({ usageLimit: 1 });
    const shoppers = [await shopper(code), await shopper(code)];

    const replies = await Promise.all(
      shoppers.map((entry, index) => entry.checkout(`limit-${index}@example.test`)),
    );

    expect(replies.map((reply) => reply.status).sort()).toEqual([201, 409]);
    expect(replies.find((reply) => reply.status === 409)!.body.code).toBe('PROMO_UNAVAILABLE');
    expect(
      replies.find((reply) => reply.status === 201)!.body.totals.discountMinor,
    ).toBeGreaterThan(0);
    expect(await usedOf(code)).toBe(1);
  });

  it('is counted once however the order goes on to be paid', async () => {
    const code = await promo();
    const order = await (await shopper(code)).checkout('paid@example.test');
    expect(await usedOf(code)).toBe(1);

    await pay(order);
    await pay(order);

    expect(await usedOf(code)).toBe(1);
  });

  it('is given back when the hold expires, and taken again by a late payment', async () => {
    const code = await promo({ usageLimit: 1 });
    const order = await (await shopper(code)).checkout('late@example.test');

    await expireHolds();
    const freed = await usedOf(code);
    const paid = await pay(order);

    expect(freed).toBe(0);
    expect(paid.body.status).toBe('confirmed');
    expect(await usedOf(code)).toBe(1);
  });

  it('honours a late payment though another guest has the use, and notes it (B52d)', async () => {
    const code = await promo({ usageLimit: 1 });
    const order = await (await shopper(code)).checkout('slow@example.test');
    await expireHolds();
    expect((await (await shopper(code)).checkout('quick@example.test')).status).toBe(201);

    const paid = await pay(order);

    expect(paid.body.status).toBe('confirmed');
    expect(await usedOf(code)).toBe(2);
    const stored = await model<Order>(Order.name).findById(order.body.orderId).lean();
    expect(stored!.totals.totalMinor).toBe(order.body.totals.totalMinor);
    expect(stored!.notes.map((note) => (note as { text: string }).text)).toEqual([
      expect.stringContaining(code),
    ]);
  });

  it('is given back when a new checkout of the same cart replaces the order', async () => {
    const code = await promo({ usageLimit: 1 });
    const { checkout } = await shopper(code);
    await checkout('again@example.test');

    const second = await checkout('again@example.test');

    expect(second.status).toBe(201);
    expect(await usedOf(code)).toBe(1);
  });

  it('is limited for each guest, and may be for a first booking only', async () => {
    const once = await promo({ perGuestLimit: 1 });
    const firstOnly = await promo({ isFirstBookingOnly: true });
    await pay(await (await shopper(once)).checkout('loyal@example.test'));

    const again = await (await shopper(once)).checkout('loyal@example.test');
    const notFirst = await (await shopper(firstOnly)).checkout('loyal@example.test');
    const other = await (await shopper(once)).checkout('new@example.test');

    expect([again.status, again.body.code]).toEqual([409, 'PROMO_UNAVAILABLE']);
    expect([notFirst.status, notFirst.body.code]).toEqual([409, 'PROMO_UNAVAILABLE']);
    expect(other.status).toBe(201);
  });

  it('is neither given nor counted on a tour the code is not for', async () => {
    const code = await promo({ productSlugs: ['sunset-camel-trek'] });

    const order = await (await shopper(code)).checkout('wrong-tour@example.test');

    expect(order.body.totals.discountMinor).toBe(0);
    expect(await usedOf(code)).toBe(0);
  });

  it('refuses a code paused after it was put in the cart', async () => {
    const code = await promo();
    const { checkout } = await shopper(code);
    await promos().updateOne({ code }, { isActive: false });

    const reply = await checkout('paused@example.test');

    expect([reply.status, reply.body.code]).toEqual([409, 'PROMO_UNAVAILABLE']);
  });
});

describe('the cart', () => {
  const discountOf = async (guest: Client) => (await guest.get('/cart')).body.totals.discountMinor;

  it('shows no discount for a code that will not be given', async () => {
    const elsewhere = await promo({ productSlugs: ['sunset-camel-trek'] });
    const paused = await promo();
    const tourOnly = await shopper(elsewhere);
    const later = await shopper(paused);

    await promos().updateOne({ code: paused }, { isActive: false });

    expect(await discountOf(tourOnly.guest)).toBe(0);
    expect(await discountOf(later.guest)).toBe(0);
  });

  it('does not take a paused or used up code', async () => {
    const paused = await promo({ isActive: false });
    const spent = await promo({ usageLimit: 1, usedCount: 1 });
    const { guest } = await shopper(await promo());

    for (const code of [paused, spent]) {
      const reply = await guest.post('/cart/promo', { code });
      expect([reply.status, reply.body.message]).toEqual([400, 'PROMO_INVALID']);
    }
  });

  it('keeps showing the discount while this cart’s own checkout holds the last use', async () => {
    const code = await promo({ usageLimit: 1 });
    const { guest, checkout } = await shopper(code);

    await checkout('own@example.test');

    expect(await discountOf(guest)).toBeGreaterThan(0);
    expect((await guest.post('/cart/promo', { code })).status).toBe(201);
  });
});

describe('a code that would leave less than a card can be charged (B52e)', () => {
  /** Leaves AED 1 of the shopper's one buggy. */
  async function almostAll(guest: Client) {
    const { subtotalMinor } = (await guest.get('/cart')).body.totals;
    return promo({ type: 'fixed', value: subtotalMinor - 100 });
  }

  it('is refused when applied, with its own reason', async () => {
    const { guest } = await shopper(await promo());
    const code = await almostAll(guest);

    const reply = await guest.post('/cart/promo', { code });

    expect([reply.status, reply.body.message]).toEqual([400, 'PROMO_BELOW_MINIMUM']);
    expect((await guest.get('/cart')).body.promoCode).not.toBe(code);
  });

  it('gives nothing and says why once the cart has shrunk under it, and stops checkout', async () => {
    const { guest, checkout } = await shopper(await promo());
    const code = await almostAll(guest);
    await promos().updateOne({ code }, { value: 1 });
    expect((await guest.post('/cart/promo', { code })).status).toBe(201);
    const { subtotalMinor } = (await guest.get('/cart')).body.totals;
    await promos().updateOne({ code }, { value: subtotalMinor - 100 });

    const cart = (await guest.get('/cart')).body;
    const started = await checkout('tiny@example.test');

    expect(cart).toMatchObject({ isPromoBelowMinimum: true, totals: { discountMinor: 0 } });
    expect([started.status, started.body.code]).toEqual([409, 'PROMO_BELOW_MINIMUM']);
    expect(await usedOf(code)).toBe(0);
  });
});
