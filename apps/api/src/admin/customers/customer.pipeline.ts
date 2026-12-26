/**
 * One row per person from their bookings and account (ADR 11). Money kept is what was taken less
 * what went back; trips of cancelled or refunded bookings are not trips. Pure.
 */
import type { CustomerExportQuery, CustomerSort } from '@safeadventures/shared';
import type { PipelineStage } from 'mongoose';
import { containing } from '../platform/pagination';

/** A checkout that failed or is still waiting never became a booking. */
export const BOOKED = ['paid', 'confirmed', 'cancelled', 'refunded', 'partially_refunded'];
const GOING_AHEAD = ['paid', 'confirmed', 'partially_refunded'];
const TAKEN = ['paid', 'partially_refunded', 'refunded'];
/** After every date, so people with no trip ahead come last. */
const NEVER = '9999';

const SORTS: Record<CustomerSort, Record<string, 1 | -1>> = {
  nextTrip: { nextKey: 1, _id: 1 },
  '-spend': { spendMinor: -1, _id: 1 },
};

export function bookedOrders(extra: Record<string, unknown> = {}): PipelineStage.Match {
  return { $match: { customerKey: { $type: 'string' }, status: { $in: BOOKED }, ...extra } };
}

/** Each booking with the money kept from it. */
export function keptMoney(payments: string): PipelineStage[] {
  return [
    { $addFields: { orderId: { $toString: '$_id' } } },
    { $lookup: { from: payments, localField: 'orderId', foreignField: 'orderId', as: 'payments' } },
    {
      $addFields: {
        kept: {
          $max: [
            0,
            {
              $subtract: [
                {
                  $sum: {
                    $map: {
                      input: {
                        $filter: {
                          input: '$payments',
                          cond: { $in: ['$$this.status', TAKEN] },
                        },
                      },
                      in: '$$this.amountMinor',
                    },
                  },
                },
                { $ifNull: ['$refundedMinor', 0] },
              ],
            },
          ],
        },
      },
    },
  ] as PipelineStage[];
}

/** Customer accounts as rows without a booking; deleted ones are nobody. */
function accounts(users: string, key: string | undefined) {
  const match = {
    role: 'customer',
    customerKey: key ?? { $type: 'string' },
    passwordHash: { $ne: 'deleted' },
  };
  const shape = { customerKey: 1, account: { name: '$name', email: '$email', phone: '$phone' } };
  return { $unionWith: { coll: users, pipeline: [{ $match: match }, { $project: shape }] } };
}

function grouped(today: string): PipelineStage[] {
  const trips = { $cond: [{ $in: ['$status', GOING_AHEAD] }, '$items.date', []] };
  const allTrips = {
    $reduce: { input: '$trips', initialValue: [], in: { $concatArrays: ['$$value', '$$this'] } },
  };
  const tripsWhere = (operator: '$lt' | '$gte') => ({
    $filter: { input: allTrips, cond: { [operator]: ['$$this', today] } },
  });
  // Accounts carry no date and so come first: `$last` then reads the latest booking.
  return [
    { $sort: { createdAt: 1, _id: 1 } },
    {
      $group: {
        _id: '$customerKey',
        account: { $max: '$account' },
        contact: { $last: '$contact' },
        source: { $last: '$source' },
        bookings: { $sum: { $cond: [{ $ifNull: ['$orderId', false] }, 1, 0] } },
        spendMinor: { $sum: '$kept' },
        firstBookedAt: { $min: '$createdAt' },
        trips: { $push: { $ifNull: [trips, []] } },
      },
    },
    {
      $project: {
        name: { $ifNull: ['$contact.name', '$account.name'] },
        email: { $ifNull: ['$contact.email', '$account.email'] },
        phone: { $ifNull: ['$contact.phone', '$account.phone', ''] },
        source: 1,
        bookings: 1,
        spendMinor: 1,
        firstBookedAt: 1,
        lastTrip: { $max: tripsWhere('$lt') },
        nextTrip: { $min: tripsWhere('$gte') },
      },
    },
    { $addFields: { nextKey: { $ifNull: ['$nextTrip', NEVER] } } },
  ] as PipelineStage[];
}

export interface Collections {
  payments: string;
  users: string;
}

/** Everyone, or the one with this key; runs on the orders. */
export function peopleStages(
  { payments, users }: Collections,
  today: string,
  key?: string,
): PipelineStage[] {
  return [
    bookedOrders(key ? { customerKey: key } : {}),
    ...keptMoney(payments),
    accounts(users, key),
    ...grouped(today),
  ] as PipelineStage[];
}

/** The people a list or export asks for, in its order. */
export function chosenStages({ q, segment, sort }: CustomerExportQuery): PipelineStage[] {
  const match: Record<string, unknown> = {};
  if (q) match.$or = ['name', 'email', 'phone'].map((field) => ({ [field]: containing(q) }));
  if (segment === 'upcoming') match.nextTrip = { $ne: null };
  if (segment === 'returning') match.bookings = { $gt: 1 };
  return [{ $match: match }, { $sort: SORTS[sort] }];
}
