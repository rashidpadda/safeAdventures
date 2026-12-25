/** Everything one day's dashboard is counted from. Each query is bounded and uses an index. */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Inventory, Order, PartnerApplication, Payment, Refund } from '../../schemas';
import { tabFilters } from '../bookings/order-list.query';

/** The screen is a to-do list, not an archive. */
const ATTENTION_LIMIT = 50;
const APPLICATION_LIMIT = 20;
const DAY_MS = 24 * 60 * 60_000;
const ORDER_FIELDS =
  'reference createdAt status source pickup items.productId items.variantId items.title ' +
  'items.variantName items.date items.slot items.pax';

export interface StoredDayOrder {
  _id: Types.ObjectId;
  reference: string;
  createdAt: Date;
  status: string;
  source: string;
  pickup?: string;
  items: {
    productId: string;
    variantId: string;
    title: { en: string };
    variantName: { en: string };
    date: string;
    slot: string;
    pax: { adult: number; child: number; infant: number };
  }[];
}

export interface StoredDayPayment {
  orderId: string;
  status: string;
  amountMinor: number;
  createdAt: Date;
  paidAt?: Date;
}

export interface Seats {
  variantId: string;
  slot: string;
  booked: number;
  capacity: number;
}

export interface DayData {
  /** Orders travelling, booked or paid for that day or the same day a week before. */
  orders: StoredDayOrder[];
  payments: StoredDayPayment[];
  refunds: { amountMinor: number; createdAt: Date }[];
  /** Failed payments and upcoming without a pickup; replaced or lapsed checkouts are neither. */
  attention: StoredDayOrder[];
  seats: Seats[];
  applicants: string[];
}

/** The instants a day in the Gulf starts and ends. */
function gulfDay(date: string, daysEarlier = 0) {
  const start = Date.parse(`${date}T00:00:00+04:00`) - daysEarlier * DAY_MS;
  return { $gte: new Date(start), $lt: new Date(start + DAY_MS) };
}

/** Money is dated by its arrival; by the checkout's start only where that was never written. */
const paidDuring = (day: { $gte: Date; $lt: Date }) => [
  { paidAt: day },
  { paidAt: null, createdAt: day },
];

@Injectable()
export class DashboardRepository {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
    @InjectModel(Refund.name) private readonly refunds: Model<Refund>,
    @InjectModel(Inventory.name) private readonly inventory: Model<Inventory>,
    @InjectModel(PartnerApplication.name)
    private readonly applications: Model<PartnerApplication>,
  ) {}

  async day(date: string): Promise<DayData> {
    const orders = await this.ordersOf(date);
    const [payments, refunds, attention, seats, applicants] = await Promise.all([
      this.paymentsOf(orders),
      this.refunds
        .find({ status: 'succeeded', createdAt: gulfDay(date) })
        .select('amountMinor createdAt')
        .lean<DayData['refunds']>(),
      this.attentionOn(date),
      this.seatsOf(date, orders),
      this.pendingApplicants(),
    ]);
    return { orders, payments, refunds, attention, seats, applicants };
  }

  private async ordersOf(date: string): Promise<StoredDayOrder[]> {
    const paidThen = await this.payments
      .find({ $or: [...paidDuring(gulfDay(date)), ...paidDuring(gulfDay(date, 7))] })
      .select('orderId')
      .lean();
    return this.orders
      .find({
        $or: [
          { createdAt: gulfDay(date) },
          { _id: { $in: paidThen.map((payment) => payment.orderId) } },
          {
            status: { $in: ['paid', 'confirmed'] },
            lastTripDate: { $gte: date },
            firstTripDate: { $lte: date },
            'items.date': date,
          },
        ],
      })
      .select(ORDER_FIELDS)
      .lean<StoredDayOrder[]>();
  }

  private paymentsOf(orders: StoredDayOrder[]) {
    return this.payments
      .find({ orderId: { $in: orders.map((order) => String(order._id)) } })
      .select('orderId status amountMinor createdAt paidAt')
      .lean<StoredDayPayment[]>();
  }

  private async attentionOn(date: string): Promise<StoredDayOrder[]> {
    const lastWeek = { $gte: gulfDay(date, 6).$gte, $lt: gulfDay(date).$lt };
    const [failed, noPickup] = await Promise.all([
      this.orders
        .find({ status: 'failed', createdAt: lastWeek, supersededAt: null, holdExpiredAt: null })
        .sort({ createdAt: -1 })
        .limit(ATTENTION_LIMIT)
        .select(ORDER_FIELDS)
        .lean<StoredDayOrder[]>(),
      this.orders
        .find(tabFilters(date).needs_pickup)
        .sort({ firstTripDate: 1, _id: 1 })
        .limit(ATTENTION_LIMIT)
        .select(ORDER_FIELDS)
        .lean<StoredDayOrder[]>(),
    ]);
    return [...failed, ...noPickup];
  }

  private seatsOf(date: string, orders: StoredDayOrder[]) {
    const variantIds = orders.flatMap((order) => order.items.map((item) => item.variantId));
    return this.inventory
      .find({ date, variantId: { $in: [...new Set(variantIds)] } })
      .select('variantId slot booked capacity')
      .lean<Seats[]>();
  }

  private async pendingApplicants(): Promise<string[]> {
    const rows = await this.applications
      .find({ status: 'pending' })
      .sort({ createdAt: -1 })
      .limit(APPLICATION_LIMIT)
      .select('companyName')
      .lean();
    return rows.map((row) => row.companyName);
  }
}
