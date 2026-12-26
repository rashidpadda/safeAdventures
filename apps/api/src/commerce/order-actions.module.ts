import { Module } from '@nestjs/common';
import { RefundRepository } from '../admin/refunds/refund.repository';
import { RefundService } from '../admin/refunds/refund.service';
import { CancelService } from './cancel.service';
import { ClosureModule } from './closures/closure.module';
import { PromoModule } from './promos/promo.module';
import { OrderStateRepository } from './order-state.repository';

/** Changes to a placed order that both the storefront and the admin make. */
@Module({
  imports: [ClosureModule, PromoModule, PromoModule],
  providers: [OrderStateRepository, RefundRepository, RefundService, CancelService],
  exports: [OrderStateRepository, RefundRepository, RefundService, CancelService],
})
export class OrderActionsModule {}
