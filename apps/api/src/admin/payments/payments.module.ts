import { Module } from '@nestjs/common';
import { PaymentListRepository } from './payment-list.repository';
import { PaymentListService } from './payment-list.service';
import { PaymentsController } from './payments.controller';

/** Money in and out, as staff see it. */
@Module({
  controllers: [PaymentsController],
  providers: [PaymentListRepository, PaymentListService],
})
export class PaymentsModule {}
