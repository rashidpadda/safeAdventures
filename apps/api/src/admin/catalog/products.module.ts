import { Module } from '@nestjs/common';
import { InventoryHorizonRepository } from '../../commerce/inventory-horizon.repository';
import { InventoryHorizonService } from '../../commerce/inventory-horizon.service';
import { ProductLifecycleService } from './product-lifecycle.service';
import { ProductRepository } from './product.repository';
import { ProductService } from './product.service';
import { ProductsController } from './products.controller';
import { VariantStockRepository } from './variant-stock.repository';
import { VariantRepository } from './variant.repository';
import { VariantService } from './variant.service';
import { VariantsController } from './variants.controller';

/** Registered in the app at the tours cut-over (B43); until then only specs load it. */
@Module({
  controllers: [ProductsController, VariantsController],
  providers: [
    ProductRepository,
    ProductService,
    ProductLifecycleService,
    VariantRepository,
    VariantStockRepository,
    VariantService,
    InventoryHorizonRepository,
    InventoryHorizonService,
  ],
})
export class ProductsModule {}
