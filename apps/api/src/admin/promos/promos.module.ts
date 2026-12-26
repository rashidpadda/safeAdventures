import { Module } from '@nestjs/common';
import { PromoRepository } from './promo.repository';
import { PromoService } from './promo.service';
import { PromosController } from './promos.controller';

/** Promo codes as staff manage them. Their uses at checkout are in `commerce/promos`. */
@Module({
  controllers: [PromosController],
  providers: [PromoRepository, PromoService],
})
export class PromosModule {}
