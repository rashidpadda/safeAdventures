/** B49: changing a day. The module is registered here until B50. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { availabilityDaySchema, type AvailabilityDay } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { InventoryHorizonService } from '../commerce/inventory-horizon.service';
import { AuditLog, Inventory, User } from '../schemas';
import { ADMIN, Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

const SOON = nextWeekday(3);
/** Past the horizon: nothing is stored until staff write it. */
const LATER = `${Number(SOON.slice(0, 4)) + 2}-03-10`;
const SLOT = '08:00';

let t: TestApp;
let admin: Client;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));
const rows = () => model<Inventory>(Inventory.name);

beforeAll(async () => {
  t = await startApp({ PAYMENT_PROVIDER: 'pay_on_arrival' }, [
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
  return { id: tour.id as string, variantId: tour.variants[0].id as string };
}
const put = (date: string, body: object, browser = admin) =>
  browser.send('PUT', `/admin/availability/${date}`, body);
const slotOf = (day: AvailabilityDay, variantId: string, slot = SLOT) =>
  day.slots.find((entry) => entry.variantId === variantId && entry.slot === slot)!;
const stored = (variantId: string, date: string, slot = SLOT) =>
  rows().findOne({ variantId, date, slot }).lean();
const quote = async (tour: { id: string; variantId: string }, date: string) => {
  const reply = await new Client(t.base).post('/pricing/quote', {
    productId: tour.id,
    variantId: tour.variantId,
    date,
    slot: SLOT,
    pax: { adult: 2, child: 0, infant: 0 },
    addons: [],
  });
  return reply.body.availability.bookable as boolean;
};

describe('PUT /admin/availability/:date', () => {
  it('sets capacity and partner hold, marks the capacity as chosen and records it', async () => {
    const tour = await tourOf('buggy-1000cc-two-seat');
    const { variantId } = tour;

    const reply = await put(SOON, {
      productId: tour.id,
      note: 'Extra driver booked',
      slots: [{ variantId, slot: SLOT, capacity: 6, partnerHold: 2 }],
    });

    expect(reply.status).toBe(200);
    const day = availabilityDaySchema.parse(reply.body);
    expect(slotOf(day, variantId)).toMatchObject({ capacity: 6, partnerHold: 2 });
    expect(day.note).toBe('Extra driver booked');
    expect(await stored(variantId, SOON)).toMatchObject({ capacitySet: true });
    const audits = model<AuditLog>(AuditLog.name);
    expect(await audits.countDocuments({ action: 'availability.update' })).toBeGreaterThan(0);
    const cleared = await put(SOON, { productId: tour.id, note: null });
    expect(cleared.body.note).toBeUndefined();
  });

  it('closes a day beyond the horizon, which stays closed, and opens it again', async () => {
    const tour = await tourOf('buggy-1000cc-two-seat');

    const closed = await put(LATER, { productId: tour.id, isClosed: true, reason: 'Eid' });
    await t.app.get(InventoryHorizonService).fill(new Date(`${LATER}T00:00:00Z`), 5);

    expect(closed.body).toMatchObject({ isClosed: true, reason: 'Eid' });
    expect(await quote(tour, LATER)).toBe(false);
    const opened = await put(LATER, { productId: tour.id, isClosed: false, reason: null });
    expect(opened.body.isClosed).toBe(false);
    expect(opened.body.reason).toBeUndefined();
    expect(await quote(tour, LATER)).toBe(true);
  });

  it('leaves a removed time closed when the day is opened', async () => {
    const tour = await tourOf('buggy-1000cc-turbo');
    const gone = { variantId: tour.variantId, date: SOON, slot: '03:00' };
    await rows().create({
      ...gone,
      capacity: 2,
      booked: 1,
      cutoffMinutes: 60,
      blocked: true,
      retired: true,
    });

    await put(SOON, { productId: tour.id, isClosed: false });

    expect((await rows().findOne(gone).lean())?.blocked).toBe(true);
  });

  it('refuses a capacity under what is taken, changing none of the departures', async () => {
    const tour = await tourOf('buggy-1000cc-two-seat');
    const { variantId } = tour;
    await rows().updateOne({ variantId, date: SOON, slot: '15:00' }, { booked: 3 });
    const before = await rows().find({ variantId, date: SOON }).sort({ slot: 1 }).lean();

    const reply = await put(SOON, {
      productId: tour.id,
      slots: [
        { variantId, slot: SLOT, capacity: 8 },
        { variantId, slot: '15:00', capacity: 2 },
      ],
    });
    const hold = await put(SOON, {
      productId: tour.id,
      slots: [{ variantId, slot: '15:00', partnerHold: 500 }],
    });

    expect([reply.status, reply.body.code]).toEqual([409, 'BELOW_TAKEN']);
    expect([hold.status, hold.body.code]).toEqual([409, 'BELOW_TAKEN']);
    expect(await rows().find({ variantId, date: SOON }).sort({ slot: 1 }).lean()).toEqual(before);
  });

  it('never ends under what a checkout took at the same moment', async () => {
    const tour = await tourOf('buggy-1000cc-two-seat');
    const { variantId } = tour;
    const date = nextWeekday(5);
    const guest = new Client(t.base);
    const selection = { productId: tour.id, variantId, date, slot: SLOT, addons: [] };
    await guest.post('/cart/items', { ...selection, pax: { adult: 2, child: 0, infant: 0 } });

    const [order, change] = await Promise.all([
      guest.post('/checkout/start', contact('race@example.test')),
      put(date, { productId: tour.id, slots: [{ variantId, slot: SLOT, capacity: 0 }] }),
    ]);

    const row = (await stored(variantId, date))!;
    expect(row.capacity).toBeGreaterThanOrEqual(row.booked + row.held);
    expect([order.status, change.status]).toContain(409);
  });

  it('knows only the tour’s own departures, and needs catalog.write', async () => {
    const tour = await tourOf('buggy-1000cc-two-seat');
    const other = await tourOf('buggy-1000cc-turbo');
    const slots = (variantId: string, slot: string) => ({
      productId: tour.id,
      slots: [{ variantId, slot, capacity: 3 }],
    });
    const user = await model<User>(User.name).create({
      email: 'reservations-day@example.test',
      name: 'Test Reservations',
      passwordHash: 'unused',
      role: 'admin',
      staffRole: 'reservations',
    });
    const reservations = new Client(t.base);
    const secret = process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me';
    const claims = { sub: user.id, role: 'admin', email: user.email };
    reservations.cookies.set('sa_access', t.app.get(JwtService).sign(claims, { secret }));

    expect((await put(SOON, slots(other.variantId, SLOT))).status).toBe(404);
    expect((await put(SOON, slots(tour.variantId, '23:45'))).status).toBe(404);
    expect((await put(SOON, { productId: tour.id })).status).toBe(400);
    expect((await put('not-a-date', { productId: tour.id, isClosed: true })).status).toBe(400);
    expect((await put(SOON, { productId: tour.id, isClosed: true }, reservations)).status).toBe(
      403,
    );
  });
});

describe('a day before today in the Gulf (B50c)', () => {
  const daysFromToday = (days: number) =>
    new Date(Date.now() + 4 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);

  it('cannot be changed, and nothing of the change is stored', async () => {
    const tour = await tourOf('buggy-1000cc-two-seat');
    const yesterday = daysFromToday(-1);
    const before = await stored(tour.variantId, yesterday);

    const reply = await put(yesterday, { productId: tour.id, isClosed: true, reason: 'Late' });

    expect([reply.status, reply.body.code]).toEqual([409, 'PAST_DATE']);
    expect(await stored(tour.variantId, yesterday)).toEqual(before);
    expect((await put(daysFromToday(0), { productId: tour.id, note: 'Today' })).status).toBe(200);
  });

  it('cannot be closed, alone or as the start of a range', async () => {
    const range = { from: daysFromToday(-1), to: daysFromToday(2) };

    const preview = await admin.get(
      `/admin/availability/close-preview?from=${range.from}&to=${range.to}`,
    );
    const close = await admin.post('/admin/availability/close', { ...range, reason: 'Late' });

    expect([preview.status, preview.body.code]).toEqual([409, 'PAST_DATE']);
    expect([close.status, close.body.code]).toEqual([409, 'PAST_DATE']);
  });
});
