import { Module } from '@nestjs/common';
import { AddonRepository } from './addon.repository';
import { AddonService } from './addon.service';
import { AddonsController } from './addons.controller';
import { InventoryHorizonModule } from '../../commerce/inventory-horizon.module';
import { PriceRuleRepository } from './price-rule.repository';
import { PriceRuleService } from './price-rule.service';
import { PriceRulesController } from './price-rules.controller';
import { ProductLifecycleService } from './product-lifecycle.service';
import { ProductRepository } from './product.repository';
import { ProductService } from './product.service';
import { ProductsController } from './products.controller';
import { ServicesController } from './services.controller';
import { VariantStockRepository } from './variant-stock.repository';
import { VariantRepository } from './variant.repository';
import { VariantService } from './variant.service';
import { VariantsController } from './variants.controller';

/** Tours, their packages, extras and price rules. */
@Module({
  imports: [InventoryHorizonModule],
  controllers: [
    ServicesController,
    ProductsController,
    VariantsController,
    AddonsController,
    PriceRulesController,
  ],
  providers: [
    ProductRepository,
    ProductService,
    ProductLifecycleService,
    VariantRepository,
    VariantStockRepository,
    VariantService,
    AddonRepository,
    AddonService,
    PriceRuleRepository,
    PriceRuleService,
  ],
})
export class ProductsModule {}
