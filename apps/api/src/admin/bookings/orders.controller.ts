import { Get, Param, Query } from '@nestjs/common';
import {
  orderListQuerySchema,
  type OrderDetail,
  type OrderList,
  type OrderListQuery,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import { ZodPipe } from '../platform/zod.pipe';
import { OrderDetailService } from './order-detail.service';
import { OrderListService } from './order-list.service';

@AdminController('orders')
export class OrdersController {
  constructor(
    private readonly lists: OrderListService,
    private readonly details: OrderDetailService,
  ) {}

  @Get()
  @Can('bookings.read')
  list(@Query(new ZodPipe(orderListQuerySchema)) query: OrderListQuery): Promise<OrderList> {
    return this.lists.list(query);
  }

  /** Keep last among the GETs: a fixed path such as `export.csv` must be declared before it. */
  @Get(':id')
  @Can('bookings.read')
  detail(@Param('id') id: string): Promise<OrderDetail> {
    return this.details.detail(id);
  }
}
