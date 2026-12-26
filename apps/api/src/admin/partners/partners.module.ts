import { Module } from '@nestjs/common';
import { PartnerRepository } from './partner.repository';
import { PartnerService } from './partner.service';
import { PartnersController } from './partners.controller';

/** Applications from companies that want to sell the tours. */
@Module({
  controllers: [PartnersController],
  providers: [PartnerRepository, PartnerService],
})
export class PartnersModule {}
