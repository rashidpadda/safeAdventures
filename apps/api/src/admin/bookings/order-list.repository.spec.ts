import {
  ORDER_SORTS,
  ORDER_STATUSES,
  ORDER_TABS,
  orderListQuerySchema,
  orderTabsOf,
} from '@safeadventures/shared';
import mongoose, { Connection, Model, Types } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import { Order, OrderSchema, Payment, PaymentSchema } from '../../schemas';
import { orderListFilters } from './order-list.query';
import { OrderListRepository } from './order-list.repository';

jest.setTimeout(120_000);

const TODAY = '2027-03-10';
const PRODUCT = String(new Types.ObjectId());

let connection: Connection;
let orders: Model<Order>;
let payments: Model<Payment>;
let repository: OrderListRepository;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  orders = connection.model<Order>(Order.name, OrderSchema);
  payments = connection.model<Payment>(Payment.name, PaymentSchema);
  await orders.init();
  repository = new OrderListRepository(orders, payments);
});

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  await Promise.all([orders.deleteMany(), payments.deleteMany()]);
});

interface Given {
  reference?: string;
  status?: string;
  dates?: string[];
  pickup?: string;
  name?: string;
  phone?: string;
  totalMinor?: number;
  productId?: string;
  bookedDay?: number;
}

let serial = 0;

async function order(given: Given = {}) {
  const dates = given.dates ?? ['2027-03-20'];
  const sorted = [...dates].sort();
  serial += 1;
  const _id = new Types.ObjectId();
  await orders.collection.insertOne({
    _id,
    reference: given.reference ?? `SA-${String(serial).padStart(5, '0')}`,
    status: given.status ?? 'confirmed',
    source: 'web',
    pickup: given.pickup ?? 'Marina',
    contact: {
      name: given.name ?? 'Noor Test',
      phone: given.phone ?? '+971500000000',
      email: 'a@b.test',
    },
    items: dates.map((date) => ({ date, productId: given.productId ?? PRODUCT })),
    totals: { totalMinor: given.totalMinor ?? 1000 },
    firstTripDate: sorted[0],
    lastTripDate: sorted[sorted.length - 1],
    createdAt: new Date(Date.UTC(2027, 0, given.bookedDay ?? 1)),
  });
  return String(_id);
}

const list = (input: object = {}) => repository.list(orderListQuerySchema.parse(input), TODAY);
const idsOf = async (input: object = {}) =>
  (await list(input)).rows.map((row) => String(row._id)).sort();

describe('order list tabs', () => {
  it('call a pickup blank exactly when JavaScript trims it to nothing', async () => {
    const spaces = ['', '\t\n', '\u00a0', '\u2028', '\u3000', '\ufeff'];
    for (const pickup of [...spaces, '\u0085', ' Marina ']) {
      const id = await order({ status: 'confirmed', dates: [TODAY], pickup });
      const isBlank = pickup.trim() === '';

      const found = await idsOf({ tab: 'needs_pickup' });

      expect([pickup, found.includes(id)]).toEqual([pickup, isBlank]);
    }
  });

  it('put every order where the shared rule does, and count them the same way', async () => {
    const dates = [['2027-03-09'], [TODAY], ['2027-03-09', '2027-04-01']];
    const expected: Record<string, string[]> = Object.fromEntries(ORDER_TABS.map((t) => [t, []]));
    for (const status of ORDER_STATUSES) {
      for (const trip of dates) {
        for (const pickup of ['', '   ', 'Marina']) {
          const id = await order({ status, dates: trip, pickup });
          for (const tab of orderTabsOf({ status, pickup, dates: trip }, TODAY)) {
            expected[tab].push(id);
          }
        }
      }
    }

    for (const tab of ORDER_TABS) {
      const found = await list({ tab, pageSize: 100 });
      expect([tab, found.rows.map((row) => String(row._id)).sort()]).toEqual([
        tab,
        expected[tab].sort(),
      ]);
      for (const other of ORDER_TABS) expect(found.counts[other]).toBe(expected[other].length);
    }
  });
});

describe('order list filters and search', () => {
  it('keeps an order when one of its trips is in the range', async () => {
    const inside = await order({ dates: ['2027-03-05', '2027-05-01'] });
    await order({ dates: ['2027-03-01', '2027-04-01'] });

    expect(await idsOf({ tripFrom: '2027-03-04', tripTo: '2027-03-06' })).toEqual([inside]);
    expect(await idsOf({ tripFrom: '2027-04-15' })).toEqual([inside]);
  });

  it('filters by tour, and the tab counts follow the filters', async () => {
    const other = String(new Types.ObjectId());
    const mine = await order({ productId: other });
    await order();

    const found = await list({ productId: other });

    expect(found.rows.map((row) => String(row._id))).toEqual([mine]);
    expect(found.counts).toMatchObject({ all: 1, upcoming: 1, pending: 0 });
  });

  it.each([
    ['the start of the reference, in any case', 'sa-wanted'],
    ['part of the guest’s name', 'lman'],
    ['part of the phone number', '555 01'],
  ])('finds by %s', async (_case, q) => {
    const wanted = await order({
      reference: 'SA-WANTED1',
      name: 'Salman Test',
      phone: '+971 555 01',
    });
    await order({ reference: 'XSA-WANTED', name: 'Other Guest', phone: '+971 444 99' });

    expect(await idsOf({ q })).toEqual([wanted]);
  });

  it('takes search text literally', async () => {
    await order();

    expect(await idsOf({ q: '.*' })).toEqual([]);
  });
});

describe('order list sorting and paging', () => {
  it.each(ORDER_SORTS)('sorts by %s, the same way on every page', async (sort) => {
    for (const [at, totalMinor] of [300, 100, 200, 100].entries()) {
      await order({ totalMinor, bookedDay: at + 1, dates: [`2027-03-1${at}`] });
    }

    const all = (await list({ sort, pageSize: 100 })).rows;
    const paged = [1, 2, 3, 4].map(
      async (page) => (await list({ sort, page, pageSize: 1 })).rows[0],
    );

    expect((await Promise.all(paged)).map((row) => String(row._id))).toEqual(
      all.map((row) => String(row._id)),
    );
    const field = sort.replace('-', '');
    const values = all.map((row) =>
      field === 'total'
        ? row.totals.totalMinor
        : field === 'tripDate'
          ? row.firstTripDate
          : row.createdAt.getTime(),
    );
    const ascending = [...values].sort((a, b) => (a! < b! ? -1 : a! > b! ? 1 : 0));
    expect(values).toEqual(sort.startsWith('-') ? ascending.reverse() : ascending);
  });

  it('answers an empty page past the end, with the true total', async () => {
    await order();

    const found = await list({ page: 9 });

    expect(found.rows).toEqual([]);
    expect(found.total).toBe(1);
  });

  it('gives the latest payment’s status for each order', async () => {
    const id = await order();
    const unpaid = await order();
    await payments.collection.insertMany([
      { orderId: id, status: 'failed', createdAt: new Date(2027, 0, 1) },
      { orderId: id, status: 'paid', createdAt: new Date(2027, 0, 2) },
    ]);

    const states = await repository.paymentStates([id, unpaid]);

    expect([...states]).toEqual([[id, 'paid']]);
  });
});

describe('order list indexes', () => {
  it.each(
    ORDER_TABS.filter((tab) => tab !== 'all').flatMap((tab) =>
      ORDER_SORTS.map((sort) => [tab, sort] as const),
    ),
  )('reads tab %s sorted by %s without scanning every order', async (tab, sort) => {
    await order();
    const { filter, order: by } = orderListFilters(
      orderListQuerySchema.parse({ tab, sort }),
      TODAY,
    );

    const plan = await orders.find(filter).sort(by).limit(25).explain('queryPlanner');

    expect(JSON.stringify((plan as any).queryPlanner.winningPlan)).not.toContain('COLLSCAN');
  });
});
