import { Module } from '@nestjs/common';
import { OrderActionsModule } from '../../commerce/order-actions.module';
import { OrderRefundRepository } from './order-refund.repository';
import { OrderRefundService } from './order-refund.service';
import { OrderRefundsController } from './order-refunds.controller';
import { PaymentListRepository } from './payment-list.repository';
import { PaymentListService } from './payment-list.service';
import { PaymentsController } from './payments.controller';

/** Money in and out, as staff see it. */
@Module({
  imports: [OrderActionsModule],
  controllers: [PaymentsController, OrderRefundsController],
  providers: [PaymentListRepository, PaymentListService, OrderRefundRepository, OrderRefundService],
})
export class PaymentsModule {}
