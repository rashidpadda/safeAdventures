import { orderDetailSchema } from '@safeadventures/shared';
import { Types } from 'mongoose';
import { toOrderDetail, type OrderDetailParts } from './order-detail.mapper';

const ID = () => new Types.ObjectId();
const PRODUCT = String(ID());
const EXTRA = String(ID());

function parts(overrides: Partial<OrderDetailParts['order']> = {}): OrderDetailParts {
  const order = {
    _id: ID(),
    reference: 'SA-10001',
    createdAt: new Date('2027-01-05T10:00:00Z'),
    updatedAt: new Date('2027-01-06T11:00:00Z'),
    status: 'confirmed',
    source: 'web',
    paymentMode: 'online',
    currency: 'AED',
    promoCode: 'DUNES10',
    pickup: 'Marina',
    requests: 'Child seat',
    email: 'noor@example.test',
    contact: { name: 'Noor Test', email: 'noor@example.test', phone: '+971500000000' },
    travellers: [{ firstName: 'Noor', lastName: 'Test', lead: true }],
    items: [
      {
        id: 'item-1',
        productId: PRODUCT,
        title: { en: 'Dune drive' },
        variantName: { en: 'Two seats' },
        date: '2027-03-02',
        slot: '08:00',
        pax: { adult: 2, child: 0, infant: 0 },
        addons: [{ id: EXTRA, qty: 2 }],
        lineTotalMinor: 1000,
        priceLines: [{ label: 'Vehicle', quantity: 1, unitMinor: 1000, totalMinor: 1000 }],
        cancellation: { kind: 'free_until_hours', hours: 24 },
        start: '2027-03-02T04:00:00.000Z',
      },
    ],
    totals: { subtotalMinor: 1000, discountMinor: 100, taxMinor: 43, totalMinor: 900 },
    refundedMinor: 0,
    notes: [{ at: '2027-01-06T09:00:00.000Z', text: 'Called', author: 'staff@example.test' }],
    ...overrides,
  };
  return {
    order,
    payments: [
      {
        _id: ID(),
        provider: 'stripe',
        status: 'paid',
        amountMinor: 900,
        createdAt: order.createdAt,
      },
    ],
    vouchers: [{ code: 'V-1', orderItemId: 'item-1' }],
    addons: [{ _id: EXTRA, name: { en: 'Quad bike' } }],
    pendingRefundMinor: 0,
    history: {
      rows: [{ createdAt: new Date('2027-01-07T00:00:00Z'), actorId: 'a', action: 'order.note' }],
      names: new Map([['a', 'Test Staff']]),
    },
    customer: {
      orders: [
        { createdAt: order.createdAt, refundedMinor: 0 },
        { createdAt: new Date('2026-06-01T00:00:00Z'), refundedMinor: 300 },
      ],
      payments: [
        { status: 'paid', amountMinor: 900 },
        { status: 'partially_refunded', amountMinor: 800 },
        { status: 'due', amountMinor: 5000 },
      ],
    },
  };
}

describe('order detail', () => {
  it('is the contract shape', () => {
    const detail = toOrderDetail(parts());

    expect(orderDetailSchema.parse(detail)).toEqual(detail);
    expect(detail).toMatchObject({
      paymentState: 'paid',
      cancelReason: null,
      updatedAt: '2027-01-06T11:00:00.000Z',
      travellers: [{ isLead: true }],
      items: [
        {
          title: 'Dune drive',
          addons: [{ name: 'Quad bike', quantity: 2 }],
          freeCancellationUntil: '2027-03-01T04:00:00.000Z',
        },
      ],
      vouchers: [{ code: 'V-1', itemId: 'item-1' }],
      history: [{ actorName: 'Test Staff', action: 'order.note' }],
    });
  });

  it('counts the customer’s bookings and the money kept from them', () => {
    // 900 + 800 taken, 300 given back; a payment only due is not money.
    expect(toOrderDetail(parts()).customer).toEqual({
      bookings: 2,
      spendMinor: 1400,
      firstBookedAt: '2026-06-01T00:00:00.000Z',
    });
  });

  it('dates a customer with no booking yet from this order', () => {
    const unpaid = {
      ...parts({ status: 'pending_payment' }),
      customer: { orders: [], payments: [] },
    };

    expect(toOrderDetail(unpaid).customer).toEqual({
      bookings: 0,
      spendMinor: 0,
      firstBookedAt: '2027-01-05T10:00:00.000Z',
    });
  });

  it('reads an old order without the newer fields, and an extra since removed', () => {
    const old = parts({
      paymentMode: undefined,
      promoCode: undefined,
      pickup: undefined,
      requests: undefined,
      travellers: undefined,
      notes: undefined,
      refundedMinor: undefined,
    });
    delete old.order.items[0].priceLines;

    const detail = toOrderDetail({ ...old, addons: [], payments: [], vouchers: [] });

    expect(orderDetailSchema.parse(detail)).toEqual(detail);
    expect(detail).toMatchObject({ paymentMode: 'online', paymentState: null, refundedMinor: 0 });
    expect(detail.items[0].addons).toEqual([{ name: 'Removed extra', quantity: 2 }]);
    expect(detail).not.toHaveProperty('promoCode');
    expect(detail.items[0]).not.toHaveProperty('priceLines');
  });
});
