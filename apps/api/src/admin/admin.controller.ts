import { Get } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import { Model } from 'mongoose';
import { AdminController as StaffOnly, Can } from './platform/admin-controller.decorator';
import { Order, Product } from '../schemas';

@ApiTags('admin')
@StaffOnly()
export class AdminController {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Product.name) private readonly products: Model<Product>,
  ) {}

  @Get('summary')
  @Can('reports.read')
  async summary() {
    const start = new Date(
      `${new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString().slice(0, 10)}T00:00:00+04:00`,
    );
    const paid = await this.orders
      .find({
        status: { $in: ['paid', 'confirmed', 'refunded', 'partially_refunded'] },
        createdAt: { $gte: start },
      })
      .lean();
    const revenueTodayMinor = paid
      .filter((order) => order.status === 'paid' || order.status === 'confirmed')
      .reduce((sum, order) => sum + order.totals.totalMinor, 0);
    const counts = new Map<string, number>();
    for (const order of paid) {
      for (const item of order.items as { title?: { en?: string } }[]) {
        const title = item.title?.en ?? 'Experience';
        counts.set(title, (counts.get(title) ?? 0) + 1);
      }
    }
    return {
      bookingsToday: paid.length,
      revenueTodayMinor,
      currency: 'AED',
      topProducts: [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([title, count]) => ({ title, count })),
    };
  }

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
