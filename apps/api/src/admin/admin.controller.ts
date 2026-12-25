import { Get } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import { Model } from 'mongoose';
import { AdminController as StaffOnly, Can } from './platform/admin-controller.decorator';
import { Product } from '../schemas';

@ApiTags('admin')
@StaffOnly()
export class AdminController {
  constructor(@InjectModel(Product.name) private readonly products: Model<Product>) {}

  @Get('products')
  @Can('catalog.write')
  productsList() {
    return this.products
      .find()
      .sort({ order: 1 })
      .select('slug title status fromPriceMinor citySlug categorySlug')
      .lean();
  }
}
