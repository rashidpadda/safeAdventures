/** B30: the day's figures, checked against a hand count. */
import { dashboardSchema } from '@safeadventures/shared';
import mongoose, { Connection, Model, Types } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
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
} from '../../schemas';
import { toDashboard } from './dashboard.mapper';
import { DashboardRepository } from './dashboard.repository';

jest.setTimeout(120_000);

const DAY = '2027-03-10';
const PRODUCT = String(new Types.ObjectId());
const VARIANT = String(new Types.ObjectId());
/** A time of day in the Gulf, which is four hours ahead of UTC. */
const gulf = (date: string, time = '10:00') => new Date(`${date}T${time}:00+04:00`);

let connection: Connection;
let orders: Model<Order>;
let payments: Model<Payment>;
let refunds: Model<Refund>;
let inventory: Model<Inventory>;
let applications: Model<PartnerApplication>;
let repository: DashboardRepository;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  orders = connection.model<Order>(Order.name, OrderSchema);
  payments = connection.model<Payment>(Payment.name, PaymentSchema);
  refunds = connection.model<Refund>(Refund.name, RefundSchema);
  inventory = connection.model<Inventory>(Inventory.name, InventorySchema);
  applications = connection.model<PartnerApplication>(
    PartnerApplication.name,
    PartnerApplicationSchema,
  );
  await Promise.all([orders.init(), payments.init(), refunds.init(), inventory.init()]);
  repository = new DashboardRepository(orders, payments, refunds, inventory, applications);
});

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  const all: Model<any>[] = [orders, payments, refunds, inventory, applications];
  await Promise.all(all.map((model) => model.deleteMany()));
});

interface Given {
  reference: string;
  bookedAt?: Date;
  status?: string;
  trip?: string;
  pickup?: string;
  child?: number;
  adult?: number;
  supersededAt?: Date;
  paid?: [status: string, amountMinor: number];
}

async function order(given: Given) {
  const _id = new Types.ObjectId();
  const { bookedAt = gulf(DAY), trip = '2027-03-20', adult = 1, child = 0 } = given;
  await orders.collection.insertOne({
    _id,
    reference: given.reference,
    status: given.status ?? 'confirmed',
    source: 'web',
    pickup: given.pickup ?? 'Marina',
    supersededAt: given.supersededAt,
    firstTripDate: trip,
    lastTripDate: trip,
    createdAt: bookedAt,
    items: [
      {
        productId: PRODUCT,
        variantId: VARIANT,
        title: { en: 'Dune drive' },
        variantName: { en: 'Two seats' },
        date: trip,
        slot: '08:00',
        pax: { adult, child, infant: 0 },
      },
    ],
  });
  if (given.paid) {
    const [status, amountMinor] = given.paid;
    await payments.collection.insertOne({
      orderId: String(_id),
      status,
      amountMinor,
      createdAt: bookedAt,
    });
  }
  return String(_id);
}

const refund = (amountMinor: number, at: Date, status = 'succeeded') =>
  refunds.collection.insertOne({
    orderId: 'x',
    paymentId: 'y',
    idempotencyKey: `key-${amountMinor}`,
    amountMinor,
    status,
    createdAt: at,
  });

const figures = async () => dashboardSchema.parse(toDashboard(DAY, await repository.day(DAY)));

describe('dashboard figures', () => {
  it('equal a hand count, pay-on-arrival and refund included', async () => {
    const today = await order({
      reference: 'SA-1',
      trip: DAY,
      adult: 2,
      pickup: '',
      paid: ['paid', 1000],
    });
    await order({ reference: 'SA-2', trip: DAY, child: 1, paid: ['due', 500] });
    const failed = await order({
      reference: 'SA-3',
      status: 'failed',
      bookedAt: gulf('2027-03-09'),
    });
    await order({ reference: 'SA-4', status: 'failed', supersededAt: gulf(DAY) });
    await order({ reference: 'SA-5', bookedAt: gulf('2027-03-03'), paid: ['refunded', 700] });
    await refund(400, gulf(DAY));
    await refund(999, gulf(DAY), 'failed');
    await refund(111, gulf('2027-03-11', '00:00'));
    await inventory.create({
      variantId: VARIANT,
      date: DAY,
      slot: '08:00',
      capacity: 10,
      booked: 3,
      cutoffMinutes: 60,
    });
    await applications.collection.insertOne({ companyName: 'Test Company 01', status: 'pending' });

    expect(await figures()).toEqual({
      date: DAY,
      currency: 'AED',
      revenueMinor: 1000,
      revenueSameDayLastWeekMinor: 700,
      newBookings: 2,
      bySource: [{ source: 'web', bookings: 2 }],
      guestsToday: 4,
      departures: [
        {
          time: '08:00',
          productId: PRODUCT,
          title: 'Dune drive',
          variant: 'Two seats',
          guests: 4,
          booked: 3,
          capacity: 10,
        },
      ],
      refundsMinor: 400,
      refundsCount: 1,
      attention: [
        {
          type: 'payment_failed',
          orderId: failed,
          reference: 'SA-3',
          text: 'The card payment did not go through',
        },
        { type: 'no_pickup', orderId: today, reference: 'SA-1', text: 'No pickup hotel yet' },
        { type: 'partner_application', text: 'Test Company 01 applied to be a partner' },
      ],
    });
  });

  it('dates money by when it arrived, and by the checkout only where that is unknown', async () => {
    const yesterday = gulf('2027-03-09', '23:50');
    const arrivedToday = await order({ reference: 'SA-9', bookedAt: yesterday });
    const arrivedYesterday = await order({ reference: 'SA-10', bookedAt: gulf(DAY, '00:05') });
    await payments.collection.insertMany([
      {
        orderId: arrivedToday,
        status: 'paid',
        amountMinor: 250,
        createdAt: yesterday,
        paidAt: gulf(DAY, '00:02'),
      },
      {
        orderId: arrivedYesterday,
        status: 'paid',
        amountMinor: 900,
        createdAt: gulf(DAY, '00:05'),
        paidAt: yesterday,
      },
    ]);
    await order({ reference: 'SA-11', paid: ['paid', 40] });

    expect(await figures()).toMatchObject({ revenueMinor: 290 });
  });

  it('counts the day from Gulf midnight to Gulf midnight', async () => {
    await order({ reference: 'SA-6', bookedAt: gulf(DAY, '00:00'), paid: ['paid', 200] });
    await order({ reference: 'SA-7', bookedAt: gulf('2027-03-09', '23:59'), paid: ['paid', 300] });
    await order({ reference: 'SA-8', bookedAt: gulf('2027-03-11', '00:00'), paid: ['paid', 500] });

    expect(await figures()).toMatchObject({ revenueMinor: 200, newBookings: 1 });
  });

  it('answers an empty day with zeros and no departures', async () => {
    expect(await figures()).toMatchObject({
      revenueMinor: 0,
      newBookings: 0,
      bySource: [{ source: 'web', bookings: 0 }],
      guestsToday: 0,
      departures: [],
      refundsCount: 0,
      attention: [],
    });
  });
});
