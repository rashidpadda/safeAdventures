import { Module } from '@nestjs/common';
import { InventoryHorizonRepository } from './inventory-horizon.repository';
import { InventoryHorizonService } from './inventory-horizon.service';

/** One horizon service for the shop and the admin. */
@Module({
  providers: [InventoryHorizonRepository, InventoryHorizonService],
  exports: [InventoryHorizonService],
})
export class InventoryHorizonModule {}
