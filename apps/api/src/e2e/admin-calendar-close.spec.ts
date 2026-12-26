/** B49b: closing days, and what that would affect. The module is registered here until B50. */
import { getModelToken } from '@nestjs/mongoose';
import { closeDaysResponseSchema } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { OrderStateRepository } from '../commerce/order-state.repository';
import { AuditLog, Closure, Variant } from '../schemas';
import { ADMIN, Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(180_000);

const DAY = nextWeekday(2);
const YEAR = Number(DAY.slice(0, 4)) + 2;

let t: TestApp;
let admin: Client;
let booked: { orderId: string; reference: string; tourId: string };
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));

const tourOf = async (slug: string) =>
  (await new Client(t.base).get(`/catalog/products/${slug}`)).body;

beforeAll(async () => {
  t = await startApp({ PAYMENT_PROVIDER: 'pay_on_arrival' }, [
    async () => (await import('../admin/calendar/calendar.module')).CalendarModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
  const guest = new Client(t.base);
  const tour = await tourOf('buggy-1000cc-two-seat');
  await guest.post('/cart/items', {
    productId: tour.id,
    variantId: tour.variants[0].id,
    date: DAY,
    slot: '08:00',
    pax: { adult: 2, child: 0, infant: 1 },
    addons: [],
  });
  const order = await guest.post('/checkout/start', contact('closing@example.test'));
  booked = { orderId: order.body.orderId, reference: order.body.reference, tourId: tour.id };
});

afterAll(async () => {
  await t?.close();
});

const preview = (query: string, browser = admin) =>
  browser.get(`/admin/availability/close-preview?${query}`);
const close = (body: object, browser = admin) => browser.post('/admin/availability/close', body);
const closures = (date: string) => model<Closure>(Closure.name).countDocuments({ date });
const selectionOf = (tour: { id: string; variants: { id: string }[] }, date: string) => ({
  productId: tour.id,
  variantId: tour.variants[0]!.id,
  date,
  slot: '08:00',
  pax: { adult: 2, child: 0, infant: 0 },
  addons: [],
});
const bookable = async (tour: { id: string; variants: { id: string }[] }, date: string) => {
  const reply = await new Client(t.base).post('/pricing/quote', selectionOf(tour, date));
  return reply.body.availability.bookable as boolean;
};

describe('closing days', () => {
  it('previews the bookings affected, changing nothing', async () => {
    const before = await closures(DAY);

    const reply = await preview(`productId=${booked.tourId}&from=${DAY}&to=${DAY}`);

    expect(closeDaysResponseSchema.parse(reply.body)).toEqual({
      closedDays: 1,
      bookings: [{ orderId: booked.orderId, reference: booked.reference, date: DAY, guests: 3 }],
    });
    expect(await closures(DAY)).toBe(before);
  });

  it('lists no booking of another tour', async () => {
    const other = await tourOf('buggy-1000cc-turbo');

    const reply = await preview(`productId=${other.id}&from=${DAY}&to=${DAY}`);

    expect(reply.body.bookings).toEqual([]);
  });

  it('closes one tour’s days with the reason, keeping its bookings and recording it', async () => {
    const reply = await close({
      productId: booked.tourId,
      from: DAY,
      to: DAY,
      reason: 'Sandstorm',
    });
    const shop = await new Client(t.base).get(
      `/catalog/products/${booked.tourId}/availability?from=${DAY}&to=${DAY}`,
    );

    expect(reply.status).toBe(201);
    expect(reply.body).toMatchObject({ closedDays: 1, bookings: [{ orderId: booked.orderId }] });
    const slots = shop.body.variants.flatMap(
      (entry: { days: { slots: { bookable: boolean }[] }[] }) => entry.days[0]!.slots,
    );
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((slot: { bookable: boolean }) => !slot.bookable)).toBe(true);
    const audits = model<AuditLog>(AuditLog.name);
    expect(await audits.countDocuments({ action: 'availability.close' })).toBe(1);
  });

  it('closes every tour for a whole year beyond the horizon', async () => {
    const reply = await close({ from: `${YEAR}-01-01`, to: `${YEAR}-12-31`, reason: 'Season' });

    expect(reply.status).toBe(201);
    expect(reply.body.closedDays).toBeGreaterThanOrEqual(365);
    const records = model<Closure>(Closure.name);
    expect(await records.countDocuments({ productId: null, date: { $gte: `${YEAR}-01-01` } })).toBe(
      reply.body.closedDays,
    );
    const tour = await tourOf('buggy-1000cc-turbo');
    expect(await bookable(tour, `${YEAR}-12-31`)).toBe(false);
  });

  it('stays closed for a package switched on after the close', async () => {
    const tour = await tourOf('buggy-1000cc-turbo');
    const variants = model<Variant>(Variant.name);
    const id = tour.variants[0].id;
    const date = nextWeekday(4);
    await variants.updateOne({ _id: id }, { isActive: false });
    await close({ productId: tour.id, from: date, to: date, reason: 'Repairs' });
    await variants.updateOne({ _id: id }, { isActive: true });

    expect(await bookable(tour, date)).toBe(false);
  });

  const seat = {
    name: { en: 'Added Later', ar: '' },
    kind: 'shared',
    minPax: 1,
    maxPax: 6,
    allowChild: false,
    allowInfant: false,
    slots: ['08:00'],
    capacity: 10,
    cutoffMinutes: 60,
    prices: [{ paxType: 'adult', amountMinor: 10000 }],
  };
  const quoteAt = async (productId: string, variantId: string, date: string, slot = '08:00') => {
    const reply = await new Client(t.base).post('/pricing/quote', {
      productId,
      variantId,
      date,
      slot,
      pax: { adult: 2, child: 0, infant: 0 },
      addons: [],
    });
    return reply.body.availability;
  };
  const addPackage = async (productId: string) => {
    const made = await admin.post(`/admin/catalog/products/${productId}/variants`, seat);
    expect(made.status).toBe(201);
    return made.body as { id: string; updatedAt: string };
  };

  it('stays closed for a package and a time added after the close', async () => {
    const tour = await tourOf('buggy-1000cc-turbo');
    const date = nextWeekday(6);
    await close({ productId: tour.id, from: date, to: date, reason: 'Repairs' });

    const added = await addPackage(tour.id);
    const changed = await admin.patch(`/admin/catalog/products/${tour.id}/variants/${added.id}`, {
      updatedAt: added.updatedAt,
      slots: ['08:00', '11:00'],
    });

    expect(changed.status).toBe(200);
    for (const slot of ['08:00', '11:00']) {
      expect(await quoteAt(tour.id, added.id, date, slot)).toMatchObject({ reason: 'BLOCKED' });
    }
  });

  it('closes a tour made after every tour was closed', async () => {
    const date = nextWeekday(1);
    await close({ from: date, to: date, reason: 'Eid' });
    const source = await tourOf('buggy-1000cc-two-seat');
    const copy = (await admin.post(`/admin/catalog/products/${source.id}/duplicate`)).body;
    const added = await addPackage(copy.id);
    const current = (await admin.get(`/admin/catalog/products/${copy.id}`)).body;
    await admin.patch(`/admin/catalog/products/${copy.id}`, {
      status: 'published',
      updatedAt: current.updatedAt,
    });

    expect(await quoteAt(copy.id, added.id, date)).toMatchObject({ reason: 'BLOCKED' });
  });

  it('wins over a checkout that had already started', async () => {
    const tour = await tourOf('buggy-1000cc-two-seat');
    const date = nextWeekday(5);
    const guest = new Client(t.base);
    await guest.post('/cart/items', selectionOf(tour, date));
    const state = t.app.get(OrderStateRepository);
    const original = state.activeQty.bind(state);
    let isClosed = false;
    jest.spyOn(state, 'activeQty').mockImplementation(async (...args) => {
      // Inside the checkout's transaction, before it writes the departure.
      if (args[3] && !isClosed) {
        isClosed = true;
        await close({ productId: tour.id, from: date, to: date, reason: 'Storm' });
      }
      return original(...args);
    });

    const order = await guest.post('/checkout/start', contact('raced@example.test'));
    jest.restoreAllMocks();

    expect(isClosed).toBe(true);
    expect(order.status).toBe(409);
  });

  it('refuses over a year, a backward range, a missing reason and an unknown tour', async () => {
    const long = await close({ from: `${YEAR}-01-01`, to: `${YEAR + 1}-01-02`, reason: 'x' });
    const backward = await preview(`from=${DAY}&to=2020-01-01`);
    const silent = await close({ from: DAY, to: DAY });
    const unknown = await close({
      productId: '000000000000000000000000',
      from: DAY,
      to: DAY,
      reason: 'x',
    });

    expect([long.status, backward.status, silent.status, unknown.status]).toEqual([
      400, 400, 400, 404,
    ]);
  });

  it('is closed to guests', async () => {
    const guest = new Client(t.base);

    expect((await preview(`from=${DAY}&to=${DAY}`, guest)).status).toBe(401);
    expect((await close({ from: DAY, to: DAY, reason: 'x' }, guest)).status).toBe(401);
  });
});
