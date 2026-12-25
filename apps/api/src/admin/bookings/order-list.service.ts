import { Injectable } from '@nestjs/common';
import { gulfDate, type OrderList, type OrderListQuery } from '@safeadventures/shared';
import { pageOf } from '../platform/pagination';
import { toOrderListItem } from './order-list.mapper';
import { OrderListRepository } from './order-list.repository';

@Injectable()
export class OrderListService {
  constructor(private readonly repository: OrderListRepository) {}

  async list(query: OrderListQuery): Promise<OrderList> {
    // The tabs turn over at midnight in the Gulf, where the trips run.
    const { rows, counts, total } = await this.repository.list(query, gulfDate(new Date()));
    const states = await this.repository.paymentStates(rows.map((row) => String(row._id)));
    const items = rows.map((row) => toOrderListItem(row, states.get(String(row._id))));
    return { ...pageOf(items, total, query), counts };
  }
}
