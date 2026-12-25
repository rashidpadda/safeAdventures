import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  ORDER_TABS,
  type OrderExportQuery,
  type OrderList,
  type OrderListQuery,
} from '@safeadventures/shared';
import { Model, Types } from 'mongoose';
import { Order, Payment } from '../../schemas';
import { pageWindow } from '../platform/pagination';
import { orderListFilters, tabFilters, type Filter } from './order-list.query';

/** The stored fields a list row is made from. */
export interface OrderListRow {
  _id: Types.ObjectId;
  reference: string;
  createdAt: Date;
  status: string;
  source: string;
  paymentMode?: string;
  pickup?: string;
  currency: string;
  contact: { name: string };
  items: {
    title: { en: string };
    variantName: { en: string };
    date: string;
    slot: string;
    pax: { adult: number; child: number; infant: number };
  }[];
  totals: { totalMinor: number };
  firstTripDate?: string;
}

const ROW_FIELDS =
  'reference createdAt status source paymentMode pickup currency contact.name totals.totalMinor ' +
  'firstTripDate items.title.en items.variantName.en items.date items.slot items.pax';

@Injectable()
export class OrderListRepository {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
  ) {}

  /** One page of the tab asked for, and how many every tab holds under the same filters. */
  async list(query: OrderListQuery, today: string) {
    const { base, filter, order } = orderListFilters(query, today);
    const { skip, limit } = pageWindow(query);
    const [rows, counts] = await Promise.all([
      this.orders
        .find(filter)
        .sort(order)
        .skip(skip)
        .limit(limit)
        .select(ROW_FIELDS)
        .lean<OrderListRow[]>(),
      this.tabCounts(base, today),
    ]);
    return { rows, counts, total: counts[query.tab] };
  }

  /** Every order the filters and tab match, in the order asked for, up to `limit`. */
  matching(query: OrderExportQuery, today: string, limit: number): Promise<OrderListRow[]> {
    const { filter, order } = orderListFilters(query, today);
    return this.orders
      .find(filter)
      .sort(order)
      .limit(limit)
      .select(ROW_FIELDS)
      .lean<OrderListRow[]>();
  }

  /** The status of each order's latest payment record, in one query. */
  async paymentStates(orderIds: string[]): Promise<Map<string, string>> {
    const rows = await this.payments
      .find({ orderId: { $in: orderIds } })
      .sort({ createdAt: 1, _id: 1 })
      .select('orderId status')
      .lean();
    return new Map(rows.map((row) => [row.orderId, row.status]));
  }

  private async tabCounts(base: Filter, today: string): Promise<OrderList['counts']> {
    const tabs = tabFilters(today);
    const [counted] = await this.orders.aggregate<Record<string, { total: number }[]>>([
      { $match: base },
      { $project: { status: 1, lastTripDate: 1, pickup: 1 } },
      {
        $facet: Object.fromEntries(
          ORDER_TABS.map((tab) => [tab, [{ $match: tabs[tab] }, { $count: 'total' }]]),
        ),
      },
    ]);
    const totalOf = (tab: string) => counted[tab]?.[0]?.total ?? 0;
    return Object.fromEntries(ORDER_TABS.map((tab) => [tab, totalOf(tab)])) as OrderList['counts'];
  }
}
