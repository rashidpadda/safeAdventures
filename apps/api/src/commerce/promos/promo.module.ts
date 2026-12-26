import { Module } from '@nestjs/common';
import { CheckoutPromo } from './checkout-promo';
import { PromoUseRepository } from './promo-use.repository';

/** The uses of promo codes, for checkout and for whatever ends an order. */
@Module({
  providers: [PromoUseRepository, CheckoutPromo],
  exports: [PromoUseRepository, CheckoutPromo],
})
export class PromoModule {}
