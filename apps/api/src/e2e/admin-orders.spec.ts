/** B19: the bookings list. The module is registered here until its screens cut over (B29). */
import { getModelToken } from '@nestjs/mongoose';
import { orderListSchema } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { User } from '../schemas';
import { ADMIN, Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
let reference: string;

beforeAll(async () => {
  t = await startApp({ PAYMENT_PROVIDER: 'pay_on_arrival' }, [
    async () => (await import('../admin/bookings/bookings.module')).BookingsModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
  reference = await twoTripBooking();
});

afterAll(async () => {
  await t?.close();
});

/** The same two guests on two days, checked out as a visitor would. */
async function twoTripBooking() {
  const guest = new Client(t.base);
  const tour = (await guest.get('/catalog/products/buggy-1000cc-two-seat')).body;
  for (const date of [nextWeekday(3), nextWeekday(10)]) {
    await guest.post('/cart/items', {
      productId: tour.id,
      variantId: tour.variants[0].id,
      date,
      slot: '08:00',
      pax: { adult: 2, child: 0, infant: 0 },
      addons: [],
    });
  }
  const started = await guest.post('/checkout/start', contact('list.guest@example.test'));
  expect(started.status).toBe(201);
  return started.body.reference as string;
}

async function listed(query = '') {
  const reply = await admin.get(`/admin/orders${query}`);
  expect(reply.status).toBe(200);
  return orderListSchema.parse(reply.body);
}

describe('GET /admin/orders', () => {
  it('answers in the contract shape, with the guests counted once over two trips', async () => {
    const page = await listed();

    expect(page).toMatchObject({ total: 1, page: 1, pageSize: 25 });
    expect(page.counts).toMatchObject({ all: 1, upcoming: 1, needs_pickup: 1, pending: 0 });
    expect(page.items[0]).toMatchObject({
      reference,
      guestName: 'Noor Test',
      pax: { adult: 2, child: 0, infant: 0 },
      paymentMode: 'pay_on_arrival',
      paymentState: 'due',
      status: 'confirmed',
    });
    expect(page.items[0].items).toHaveLength(2);
  });

  it.each([
    ['its reference', () => reference.slice(0, 5).toLowerCase()],
    ['the guest’s name', () => 'oor te'],
    ['the phone number', () => '1112233'],
  ])('finds a booking by %s', async (_case, q) => {
    expect((await listed(`?q=${encodeURIComponent(q())}`)).total).toBe(1);
  });

  it('refuses a query outside the contract with 400', async () => {
    for (const query of ['?tab=everything', '?pageSize=101', '?tripFrom=2027-02-30', '?x=1']) {
      const reply = await admin.get(`/admin/orders${query}`);
      expect([query, reply.status, reply.body.code]).toEqual([query, 400, 'VALIDATION_FAILED']);
    }
  });

  it('is closed to the signed out and to customers', async () => {
    const customer = new Client(t.base);
    await customer.post('/auth/register', {
      email: 'list.customer@example.test',
      password: 'Sturdy!Pass2027',
      name: 'Test Customer',
    });

    expect((await new Client(t.base).get('/admin/orders')).status).toBe(401);
    expect((await customer.get('/admin/orders')).status).toBe(403);
  });

  it.each(['reservations', 'finance'] as const)('is open to %s', async (staffRole) => {
    const users: Model<User> = t.app.get(getModelToken(User.name));
    await users.updateOne({ email: ADMIN.email }, { staffRole });

    expect((await admin.get('/admin/orders')).status).toBe(200);
  });
});
