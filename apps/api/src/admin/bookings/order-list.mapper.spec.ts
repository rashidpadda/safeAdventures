import { orderListItemSchema } from '@safeadventures/shared';
import { Types } from 'mongoose';
import { toOrderListItem } from './order-list.mapper';
import type { OrderListRow } from './order-list.repository';

const item = (date: string, adult: number, child = 0) => ({
  title: { en: 'Dune drive', ar: 'x' },
  variantName: { en: 'Two seats', ar: 'x' },
  date,
  slot: '08:00',
  pax: { adult, child, infant: 0 },
});

const row = (fields: Partial<OrderListRow> = {}): OrderListRow => ({
  _id: new Types.ObjectId(),
  reference: 'SA-10001',
  createdAt: new Date('2027-01-05T10:00:00Z'),
  status: 'confirmed',
  source: 'web',
  paymentMode: 'online',
  pickup: 'Marina',
  currency: 'AED',
  contact: { name: 'Noor Test' },
  items: [item('2027-03-02', 2, 1), item('2027-03-04', 3)],
  totals: { totalMinor: 89900 },
  ...fields,
});

describe('order list row', () => {
  it('is the contract shape, with English titles and nothing else stored', () => {
    const mapped = toOrderListItem(row(), 'paid');

    expect(orderListItemSchema.parse(mapped)).toEqual(mapped);
    expect(mapped).toMatchObject({
      guestName: 'Noor Test',
      bookedAt: '2027-01-05T10:00:00.000Z',
      paymentState: 'paid',
      items: [
        { title: 'Dune drive', variant: 'Two seats', date: '2027-03-02', slot: '08:00' },
        { date: '2027-03-04' },
      ],
    });
  });

  it('counts the people once however many trips they take', () => {
    expect(toOrderListItem(row(), undefined).pax).toEqual({ adult: 3, child: 1, infant: 0 });
  });

  it('reads an order stored without the newer fields', () => {
    const mapped = toOrderListItem(row({ paymentMode: undefined, pickup: undefined }), undefined);

    expect(mapped).toMatchObject({ paymentMode: 'online', pickup: '', paymentState: null });
  });

  it('fails loudly on a status the contract does not know', () => {
    expect(() => toOrderListItem(row({ status: 'lost' }), undefined)).toThrow('lost');
  });
});
