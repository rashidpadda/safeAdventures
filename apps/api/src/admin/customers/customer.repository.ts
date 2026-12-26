import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { CustomerCounts, CustomerExportQuery } from '@safeadventures/shared';
import { Model, Types, type PipelineStage } from 'mongoose';
import { Order, Payment, User } from '../../schemas';
import { bookedOrders, chosenStages, keptMoney, peopleStages } from './customer.pipeline';

/** More bookings than one guest makes; keeps the read bounded. */
const PERSON_ORDERS = 500;

export interface StoredPerson {
  _id: string;
  name: string;
  email: string;
  phone: string;
  source?: string | null;
  bookings: number;
  spendMinor: number;
  lastTrip?: string | null;
  nextTrip?: string | null;
}

export interface PersonOrder {
  _id: Types.ObjectId;
  reference: string;
  createdAt: Date;
  status: string;
  totals: { totalMinor: number };
}

type PeopleCounts = Pick<CustomerCounts, 'customers' | 'booked' | 'returning' | 'newThisMonth'>;

@Injectable()
export class CustomerRepository {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
    @InjectModel(User.name) private readonly users: Model<User>,
  ) {}

  async page(query: CustomerExportQuery, today: string, window: { skip: number; limit: number }) {
    const [found] = await this.run<{ rows: StoredPerson[]; matched: { total: number }[] }>([
      ...this.people(today),
      ...chosenStages(query),
      {
        $facet: {
          rows: [{ $skip: window.skip }, { $limit: window.limit }],
          matched: [{ $count: 'total' }],
        },
      },
    ]);
    return { rows: found.rows, total: found.matched[0]?.total ?? 0 };
  }

  matching(query: CustomerExportQuery, today: string, limit: number): Promise<StoredPerson[]> {
    return this.run<StoredPerson>([
      ...this.people(today),
      ...chosenStages(query),
      { $limit: limit },
    ]);
  }

  async person(key: string, today: string): Promise<StoredPerson | null> {
    const [found] = await this.run<StoredPerson>(this.people(today, key));
    return found ?? null;
  }

  ordersOf(key: string): Promise<PersonOrder[]> {
    return this.orders
      .find(bookedOrders({ customerKey: key }).$match)
      .sort({ createdAt: -1 })
      .limit(PERSON_ORDERS)
      .select('reference createdAt status totals.totalMinor')
      .lean<PersonOrder[]>();
  }

  /** How many people there are, whatever the list is filtered to. */
  async counts(today: string, monthStart: Date): Promise<PeopleCounts> {
    const oneIf = (condition: object) => ({ $sum: { $cond: [condition, 1, 0] } });
    const [counted] = await this.run<PeopleCounts>([
      ...this.people(today),
      {
        $group: {
          _id: null,
          customers: { $sum: 1 },
          booked: oneIf({ $gt: ['$bookings', 0] }),
          returning: oneIf({ $gt: ['$bookings', 1] }),
          newThisMonth: oneIf({ $gte: ['$firstBookedAt', monthStart] }),
        },
      },
    ]);
    return counted ?? { customers: 0, booked: 0, returning: 0, newThisMonth: 0 };
  }

  /** Money kept from bookings made since then, and from how many of them. */
  async collectedSince(since: Date) {
    const [found] = await this.run<{ collectedMinor: number; collectedBookings: number }>([
      bookedOrders({ createdAt: { $gte: since } }),
      ...keptMoney(this.payments.collection.name),
      { $match: { kept: { $gt: 0 } } },
      {
        $group: { _id: null, collectedMinor: { $sum: '$kept' }, collectedBookings: { $sum: 1 } },
      },
    ]);
    return {
      collectedMinor: found?.collectedMinor ?? 0,
      collectedBookings: found?.collectedBookings ?? 0,
    };
  }

  private people(today: string, key?: string): PipelineStage[] {
    const collections = {
      payments: this.payments.collection.name,
      users: this.users.collection.name,
    };
    return peopleStages(collections, today, key);
  }

  private run<Row>(stages: PipelineStage[]): Promise<Row[]> {
    return this.orders.aggregate<Row>(stages).allowDiskUse(true);
  }
}
