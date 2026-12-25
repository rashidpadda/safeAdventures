import { Module } from '@nestjs/common';
import { OrderDetailRepository } from './order-detail.repository';
import { OrderDetailService } from './order-detail.service';
import { OrderListRepository } from './order-list.repository';
import { OrderListService } from './order-list.service';
import { OrdersController } from './orders.controller';

/** Registered in the app at the bookings cut-over (B29); until then only specs load it. */
@Module({
  controllers: [OrdersController],
  providers: [OrderListRepository, OrderListService, OrderDetailRepository, OrderDetailService],
})
export class BookingsModule {}
