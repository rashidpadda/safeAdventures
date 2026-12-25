import { Module } from '@nestjs/common';
import { OrderActionsModule } from '../../commerce/order-actions.module';
import { OrderCancelService } from './order-cancel.service';
import { OrderChangesRepository } from './order-changes.repository';
import { OrderChangesService } from './order-changes.service';
import { OrderExportService } from './order-export.service';
import { OrderDetailRepository } from './order-detail.repository';
import { OrderDetailService } from './order-detail.service';
import { OrderListRepository } from './order-list.repository';
import { OrderListService } from './order-list.service';
import { OrdersController } from './orders.controller';

/** Registered in the app at the bookings cut-over (B29); until then only specs load it. */
@Module({
  imports: [OrderActionsModule],
  controllers: [OrdersController],
  providers: [
    OrderListRepository,
    OrderListService,
    OrderDetailRepository,
    OrderDetailService,
    OrderCancelService,
    OrderChangesRepository,
    OrderChangesService,
    OrderExportService,
  ],
})
export class BookingsModule {}
