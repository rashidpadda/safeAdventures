/** B53: what the codes brought in. Each booking is counted once; revenue is the money kept. */
import { getModelToken } from '@nestjs/mongoose';
import { promoStatsSchema } from '@safeadventures/shared';
import { Types, type Model } from 'mongoose';
import { Order, Payment } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));

beforeAll(async () => {
  t = await startApp({}, [
    async () => (await import('../admin/promos/promos.module')).PromosModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
});

afterAll(async () => {
  await t?.close();
});

let number = 0;
interface Booking {
  status?: string;
  code?: string;
  discountMinor?: number;
  paidMinor?: number;
  refundedMinor?: number;
  daysAgo?: number;
}

/** An order and its payment, written as stored. */
async function booking({
  status = 'confirmed',
  code,
  discountMinor = 0,
  paidMinor = 10_000,
  refundedMinor = 0,
  daysAgo = 0,
}: Booking) {
  const _id = new Types.ObjectId();
  await model<Order>(Order.name).collection.insertOne({
    _id,
    reference: `SA-STATS${(number += 1)}`,
    status,
    ...(code && { promoCode: code }),
    totals: { discountMinor },
    refundedMinor,
    createdAt: new Date(Date.now() - daysAgo * 86_400_000),
  });
  await model<Payment>(Payment.name).collection.insertOne({
    orderId: String(_id),
    providerRef: `stats_${number}`,
    amountMinor: paidMinor,
    status: status === 'pending_payment' ? 'requires_action' : 'paid',
  });
}

const stats = async (days: number) => {
  const reply = await admin.get(`/admin/promos/stats?days=${days}`);
  expect(reply.status).toBe(200);
  return promoStatsSchema.parse(reply.body);
};

describe('promo figures', () => {
  it('are empty before any booking', async () => {
    expect(await stats(30)).toEqual({
      codes: [],
      totals: { bookings: 0, bookingsWithCode: 0, discountMinor: 0, revenueMinor: 0 },
    });
  });

  it('count each booking of the days asked for once, with the money kept', async () => {
    await booking({ code: 'BIG', discountMinor: 500, paidMinor: 9_000 });
    await booking({ code: 'BIG', discountMinor: 500, paidMinor: 9_000, status: 'paid' });
    await booking({
      code: 'SMALL',
      discountMinor: 100,
      paidMinor: 4_000,
      refundedMinor: 1_000,
      status: 'partially_refunded',
    });
    await booking({ paidMinor: 7_000 });
    // Not bookings: a lapsed checkout, one still open, and one outside the days.
    await booking({ code: 'BIG', status: 'expired', paidMinor: 0 });
    await booking({ code: 'BIG', status: 'pending_payment' });
    await booking({ code: 'BIG', daysAgo: 45 });
    // Cancelled with a fee kept: money, but no redemption.
    await booking({ code: 'SMALL', status: 'refunded', paidMinor: 2_000, refundedMinor: 1_500 });

    expect(await stats(30)).toEqual({
      codes: [
        { code: 'BIG', redemptions: 2, discountMinor: 1000, revenueMinor: 18_000 },
        { code: 'SMALL', redemptions: 1, discountMinor: 100, revenueMinor: 3_500 },
      ],
      totals: { bookings: 4, bookingsWithCode: 3, discountMinor: 1100, revenueMinor: 21_500 },
    });
    expect((await stats(60)).totals.bookings).toBe(5);
  });

  it('need pricing.write and a sensible number of days', async () => {
    expect((await new Client(t.base).get('/admin/promos/stats?days=30')).status).toBe(401);
    expect((await admin.get('/admin/promos/stats?days=0')).status).toBe(400);
    expect((await admin.get('/admin/promos/stats')).status).toBe(400);
  });
});
