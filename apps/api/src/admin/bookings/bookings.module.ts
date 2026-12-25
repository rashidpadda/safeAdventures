import { Module } from '@nestjs/common';
import { OrderListRepository } from './order-list.repository';
import { OrderListService } from './order-list.service';
import { OrdersController } from './orders.controller';

/** Registered in the app at the bookings cut-over (B29); until then only specs load it. */
@Module({
  controllers: [OrdersController],
  providers: [OrderListRepository, OrderListService],
})
export class BookingsModule {}
