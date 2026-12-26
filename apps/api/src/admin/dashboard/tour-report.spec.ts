/** B32: the per-tour report, checked against a hand count. */
import { tourReportSchema } from '@safeadventures/shared';
import mongoose, { Connection, Model, Types } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import { ClosureRepository } from '../../commerce/closures/closure.repository';
import {
  Closure,
  ClosureSchema,
  Inventory,
  InventorySchema,
  Order,
  OrderSchema,
  Payment,
  PaymentSchema,
  Variant,
  VariantSchema,
} from '../../schemas';
import { TourReportRepository } from './tour-report.repository';
import { TourReportService } from './tour-report.service';

jest.setTimeout(120_000);

const RANGE = { from: '2027-03-01', to: '2027-03-31' };
const BUGGY = String(new Types.ObjectId());
const SAFARI = String(new Types.ObjectId());
const VEHICLES = new Types.ObjectId();
const SEATS = new Types.ObjectId();

let connection: Connection;
let orders: Model<Order>;
let payments: Model<Payment>;
let inventory: Model<Inventory>;
let variants: Model<Variant>;
let closures: Model<Closure>;
let service: TourReportService;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  orders = connection.model<Order>(Order.name, OrderSchema);
  payments = connection.model<Payment>(Payment.name, PaymentSchema);
  inventory = connection.model<Inventory>(Inventory.name, InventorySchema);
  variants = connection.model<Variant>(Variant.name, VariantSchema);
  await Promise.all([orders.init(), payments.init(), inventory.init()]);
  closures = connection.model<Closure>(Closure.name, ClosureSchema);
  service = new TourReportService(
    new TourReportRepository(
      orders,
      payments,
      inventory,
      variants,
      new ClosureRepository(closures),
    ),
  );
});

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

const line = (productId: string, lineTotalMinor: number, date = '2027-03-02') => ({
  productId,
  title: { en: productId === BUGGY ? 'Buggy' : 'Safari' },
  date,
  slot: '08:00',
  pax: { adult: 2, child: 0, infant: 0 },
  lineTotalMinor,
});

async function order(status: string, items: ReturnType<typeof line>[], paid: number, back = 0) {
  const _id = new Types.ObjectId();
  const dates = items.map((item) => item.date).sort();
  await orders.collection.insertOne({
    _id,
    reference: `SA-${_id}`,
    status,
    items,
    refundedMinor: back,
    firstTripDate: dates[0],
    lastTripDate: dates.at(-1),
  });
  await payments.collection.insertOne({ orderId: String(_id), status: 'paid', amountMinor: paid });
}

const seats = (variantId: Types.ObjectId, capacity: number, booked: number, blocked = false) =>
  inventory.create({
    variantId: String(variantId),
    date: blocked ? '2027-03-03' : '2027-03-02',
    slot: '08:00',
    capacity,
    booked,
    blocked,
    cutoffMinutes: 60,
  });

describe('tour report', () => {
  it('equals a hand count: remainder on the first line, each booking once', async () => {
    await variants.collection.insertMany([
      { _id: VEHICLES, productId: BUGGY },
      { _id: SEATS, productId: SAFARI },
    ]);
    await order('confirmed', [line(BUGGY, 1000), line(SAFARI, 2000)], 1000);
    await order('cancelled', [line(BUGGY, 500)], 500, 200);
    await order('failed', [line(BUGGY, 900)], 900);
    await order('confirmed', [line(BUGGY, 900, '2027-04-02')], 900);
    await seats(VEHICLES, 10, 1);
    await seats(VEHICLES, 99, 0, true);
    await seats(SEATS, 20, 4);
    // A day closed to the buggy offers nothing, though its departure is stored.
    await inventory.create({
      variantId: String(VEHICLES),
      date: '2027-03-09',
      slot: '08:00',
      capacity: 50,
      booked: 0,
      cutoffMinutes: 60,
    });
    await closures.create([
      { productId: null, date: '2027-03-09', isClosed: true },
      // The safari opened that day again: its own record wins.
      { productId: SAFARI, date: '2027-03-09', isClosed: false },
    ]);

    const report = tourReportSchema.parse(await service.report(RANGE));

    expect(report.rows).toEqual([
      {
        productId: SAFARI,
        title: 'Safari',
        bookings: 1,
        guests: 2,
        revenueMinor: 666,
        fillRate: 0.2,
      },
      {
        productId: BUGGY,
        title: 'Buggy',
        bookings: 1,
        guests: 2,
        revenueMinor: 634,
        fillRate: 0.1,
      },
    ]);
    expect(report.totals).toEqual({
      bookings: 1,
      guests: 2,
      revenueMinor: 1300,
      fillRate: 5 / 30,
    });
  });

  it('has no fill rate, and no rows, for a range with nothing in it', async () => {
    const report = await service.report({ from: '2030-01-01', to: '2030-01-31' });

    expect(report).toEqual({
      rows: [],
      totals: { bookings: 0, guests: 0, revenueMinor: 0, fillRate: null },
    });
  });
});
