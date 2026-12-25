import { Module } from '@nestjs/common';
import { ProductRepository } from './product.repository';
import { ProductService } from './product.service';
import { ProductsController } from './products.controller';

/** Registered in the app at the tours cut-over (B43); until then only specs load it. */
@Module({
  controllers: [ProductsController],
  providers: [ProductRepository, ProductService],
})
export class ProductsModule {}
