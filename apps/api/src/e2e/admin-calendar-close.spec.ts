/** B49b: closing days, and what that would affect. The module is registered here until B50. */
import { getModelToken } from '@nestjs/mongoose';
import { closeDaysResponseSchema } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { AuditLog, Inventory, Product } from '../schemas';
import { ADMIN, Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(180_000);

const DAY = nextWeekday(2);
const YEAR = Number(DAY.slice(0, 4)) + 2;

let t: TestApp;
let admin: Client;
let booked: { orderId: string; reference: string; tourId: string };
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));
const rows = () => model<Inventory>(Inventory.name);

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
    pax: { adult: 2, child: 0, infant: 0 },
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
const blockedOn = (date: string) => rows().countDocuments({ date, blocked: true });

describe('closing days', () => {
  it('previews the bookings affected, changing nothing', async () => {
    const before = await blockedOn(DAY);

    const reply = await preview(`productId=${booked.tourId}&from=${DAY}&to=${DAY}`);

    expect(closeDaysResponseSchema.parse(reply.body)).toEqual({
      closedDays: 1,
      bookings: [{ orderId: booked.orderId, reference: booked.reference, date: DAY, guests: 2 }],
    });
    expect(await blockedOn(DAY)).toBe(before);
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
    const tours = await model<Product>(Product.name).countDocuments({ deletedAt: null });

    const reply = await close({ from: `${YEAR}-01-01`, to: `${YEAR}-12-31`, reason: 'Season' });

    expect(tours).toBeGreaterThan(1);
    expect(reply.status).toBe(201);
    expect(reply.body.closedDays).toBeGreaterThanOrEqual(365);
    const last = `${YEAR}-12-31`;
    expect(await rows().countDocuments({ date: last, blocked: false })).toBe(0);
    expect(await blockedOn(last)).toBeGreaterThan(tours);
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
