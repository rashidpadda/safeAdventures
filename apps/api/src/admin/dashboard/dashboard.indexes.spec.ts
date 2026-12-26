/** B33a: no dashboard query reads a whole collection. The real methods run under the profiler. */
import mongoose, { Connection, Types } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import { ClosureRepository } from '../../commerce/closures/closure.repository';
import {
  Inventory,
  InventorySchema,
  Order,
  OrderSchema,
  PartnerApplication,
  PartnerApplicationSchema,
  Payment,
  PaymentSchema,
  Refund,
  RefundSchema,
  Variant,
  VariantSchema,
  Closure,
  ClosureSchema,
} from '../../schemas';
import { DashboardRepository } from './dashboard.repository';
import { ManifestRepository } from './manifest.repository';
import { TourReportRepository } from './tour-report.repository';

jest.setTimeout(120_000);

const DAY = '2027-03-10';
let connection: Connection;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
});

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

/** Something in every collection: an empty one is answered without any plan. */
async function seed() {
  const models = {
    orders: connection.model<Order>(Order.name, OrderSchema),
    payments: connection.model<Payment>(Payment.name, PaymentSchema),
    refunds: connection.model<Refund>(Refund.name, RefundSchema),
    inventory: connection.model<Inventory>(Inventory.name, InventorySchema),
    applications: connection.model<PartnerApplication>(
      PartnerApplication.name,
      PartnerApplicationSchema,
    ),
    variants: connection.model<Variant>(Variant.name, VariantSchema),
  };
  await Promise.all(Object.values(models).map((model) => model.init()));
  const _id = new Types.ObjectId();
  const variantId = String(new Types.ObjectId());
  const at = new Date(`${DAY}T10:00:00+04:00`);
  await models.orders.collection.insertOne({
    _id,
    reference: 'SA-1',
    status: 'confirmed',
    createdAt: at,
    firstTripDate: DAY,
    lastTripDate: DAY,
    items: [{ variantId, date: DAY, slot: '08:00' }],
  });
  await models.payments.collection.insertOne({ orderId: String(_id), createdAt: at, paidAt: at });
  await models.refunds.collection.insertOne({ status: 'succeeded', createdAt: at });
  await models.inventory.collection.insertOne({ variantId, date: DAY, slot: '08:00' });
  await models.applications.collection.insertOne({ status: 'pending', createdAt: at });
  return models;
}

it('every dashboard, manifest and report query uses an index', async () => {
  const { orders, payments, refunds, inventory, applications, variants } = await seed();
  const closures = connection.model<Closure>(Closure.name, ClosureSchema);
  await closures.init();
  await connection.db!.command({ profile: 2 });

  await new DashboardRepository(orders, payments, refunds, inventory, applications).day(DAY);
  await new ManifestRepository(orders).ordersOn(DAY);
  const reports = new TourReportRepository(
    orders,
    payments,
    inventory,
    variants,
    new ClosureRepository(closures),
  );
  await reports.orderRows({ from: DAY, to: DAY }, 10);
  await reports.seats({ from: DAY, to: DAY });

  await connection.db!.command({ profile: 0 });
  const profiled = await connection.db!.collection('system.profile').find().toArray();
  const scans = profiled
    .filter((entry) => String(entry.planSummary ?? '').includes('COLLSCAN'))
    .map((entry) => `${entry.ns} ${JSON.stringify(entry.command?.filter ?? entry.command)}`);
  expect(profiled.length).toBeGreaterThan(8);
  expect(scans).toEqual([]);
});
