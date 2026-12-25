import { Get, Query } from '@nestjs/common';
import { orderListQuerySchema, type OrderList, type OrderListQuery } from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import { ZodPipe } from '../platform/zod.pipe';
import { OrderListService } from './order-list.service';

@AdminController('orders')
export class OrdersController {
  constructor(private readonly lists: OrderListService) {}

  @Get()
  @Can('bookings.read')
  list(@Query(new ZodPipe(orderListQuerySchema)) query: OrderListQuery): Promise<OrderList> {
    return this.lists.list(query);
  }
}
