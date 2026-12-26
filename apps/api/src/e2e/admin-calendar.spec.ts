/** B48: the month of a tour's departures. The module is registered here until B50. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import {
  availabilityMonthSchema,
  seatsLeft,
  type AvailabilityDay,
  type StaffRole,
} from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { Hold, Inventory, Product, User, Variant } from '../schemas';
import { ADMIN, Client, TestApp, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

const DAY = nextWeekday(2);
const MONTH = DAY.slice(0, 7);
/** Far past the horizon: no departure is stored. */
const FAR = `${Number(MONTH.slice(0, 4)) + 2}-02`;

let t: TestApp;
let admin: Client;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));
const rows = () => model<Inventory>(Inventory.name);

beforeAll(async () => {
  t = await startApp({}, [
    async () => (await import('../admin/calendar/calendar.module')).CalendarModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
});

afterAll(async () => {
  await t?.close();
});

async function tourOf(slug: string) {
  const tour = (await new Client(t.base).get(`/catalog/products/${slug}`)).body;
  return { id: tour.id as string, variant: tour.variants[0] };
}
const monthOf = async (productId: string, month: string) => {
  const reply = await admin.get(`/admin/availability?productId=${productId}&month=${month}`);
  expect(reply.status).toBe(200);
  return availabilityMonthSchema.parse(reply.body);
};
const dayOf = (days: AvailabilityDay[], date: string) => days.find((day) => day.date === date)!;
const slotOf = (day: AvailabilityDay, variantId: string, slot: string) =>
  day.slots.find((entry) => entry.variantId === variantId && entry.slot === slot);

describe('GET /admin/availability', () => {
  it('has every date of the month, building unstored days from the package', async () => {
    const { id, variant } = await tourOf('buggy-1000cc-two-seat');
    const stored = await model<Variant>(Variant.name).findById(variant.id).lean();

    const days = await monthOf(id, FAR);

    expect(days).toHaveLength(28 + (Number(FAR.slice(0, 4)) % 4 === 0 ? 1 : 0));
    expect(days[0]).toMatchObject({ date: `${FAR}-01`, isClosed: false });
    expect(slotOf(days[0]!, variant.id, variant.slots[0])).toEqual({
      variantId: variant.id,
      slot: variant.slots[0],
      unit: 'vehicles',
      capacity: stored!.capacity,
      booked: 0,
      held: 0,
      partnerHold: 0,
    });
  });

  it('counts seats on a shared package', async () => {
    const { id } = await tourOf('classic-evening-safari');

    const [first] = await monthOf(id, FAR);

    expect(first!.slots[0]!.unit).toBe('seats');
  });

  it('shows what is stored, and only holds still running', async () => {
    const { id, variant } = await tourOf('buggy-1000cc-two-seat');
    const where = { variantId: variant.id, date: DAY, slot: variant.slots[0] };
    await rows().updateOne(where, { $set: { capacity: 9, booked: 2, partnerHold: 1 } });
    const hold = { ...where, orderId: 'o', cartId: 'c' };
    await model<Hold>(Hold.name).create([
      { ...hold, qty: 3, expiresAt: new Date(Date.now() + 60_000) },
      { ...hold, qty: 5, expiresAt: new Date(Date.now() - 60_000) },
    ]);

    const slot = slotOf(dayOf(await monthOf(id, MONTH), DAY), variant.id, variant.slots[0])!;
    const shop = await new Client(t.base).get(
      `/catalog/products/${id}/availability?from=${DAY}&to=${DAY}`,
    );

    expect(slot).toMatchObject({ capacity: 9, booked: 2, held: 3, partnerHold: 1 });
    // The calendar and the storefront agree on what is left.
    expect(shop.body.variants[0].days[0].slots[0].remaining).toBe(seatsLeft(slot));
  });

  it('is closed, with its reason and note, when every departure is', async () => {
    const { id, variant } = await tourOf('buggy-1000cc-turbo');
    const onDay = { date: DAY, variantId: { $regex: '.' } };
    const tourRows = (await model<Variant>(Variant.name).find({ productId: id }).lean()).map(
      (row) => String(row._id),
    );
    await rows().updateMany(
      { ...onDay, variantId: { $in: tourRows } },
      { $set: { blocked: true, reason: 'Sandstorm', note: 'Call drivers' } },
    );

    const closed = dayOf(await monthOf(id, MONTH), DAY);
    await rows().updateOne(
      { variantId: variant.id, date: DAY, slot: variant.slots[0] },
      { $set: { blocked: false } },
    );
    const open = dayOf(await monthOf(id, MONTH), DAY);

    expect(closed).toMatchObject({ isClosed: true, reason: 'Sandstorm', note: 'Call drivers' });
    expect(open.isClosed).toBe(false);
  });

  it('still shows a removed time that has guests, and hides an empty one', async () => {
    const { id, variant } = await tourOf('buggy-1000cc-two-seat');
    const gone = { variantId: variant.id, date: DAY, cutoffMinutes: 60, capacity: 2 };
    await rows().create([
      { ...gone, slot: '03:00', booked: 1, blocked: true, retired: true },
      { ...gone, slot: '04:00', blocked: true, retired: true },
    ]);

    const day = dayOf(await monthOf(id, MONTH), DAY);

    expect(slotOf(day, variant.id, '03:00')).toMatchObject({ booked: 1 });
    expect(slotOf(day, variant.id, '04:00')).toBeUndefined();
    expect(day.isClosed).toBe(false);
  });

  it('refuses a bad month or tour, and staff without catalog.write', async () => {
    const { id } = await tourOf('buggy-1000cc-two-seat');
    const path = (productId: string, month: string) =>
      `/admin/availability?productId=${productId}&month=${month}`;
    const deleted = await model<Product>(Product.name).findOne({ slug: 'sunset-camel-trek' });
    await deleted!.updateOne({ deletedAt: new Date() });

    expect((await admin.get(path(id, '2027-13'))).status).toBe(400);
    expect((await admin.get(path('000000000000000000000000', MONTH))).status).toBe(404);
    expect((await admin.get(path(deleted!.id, MONTH))).status).toBe(404);
    expect((await new Client(t.base).get(path(id, MONTH))).status).toBe(401);
    for (const role of ['reservations', 'finance'] as const) {
      expect((await (await staff(role)).get(path(id, MONTH))).status).toBe(403);
    }
  });
});

async function staff(staffRole: StaffRole) {
  const user = await model<User>(User.name).create({
    email: `${staffRole}-calendar@example.test`,
    name: `Test ${staffRole}`,
    passwordHash: 'unused',
    role: 'admin',
    staffRole,
  });
  const browser = new Client(t.base);
  const claims = { sub: user.id, role: 'admin', email: user.email };
  const secret = process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me';
  browser.cookies.set('sa_access', t.app.get(JwtService).sign(claims, { secret }));
  return browser;
}
