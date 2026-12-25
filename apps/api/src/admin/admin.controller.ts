import { Body, Get, Param, Post } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Model } from 'mongoose';
import { Req } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.guard';
import { AdminController as StaffOnly, Can } from './platform/admin-controller.decorator';
import { BookingService } from '../commerce/booking.service';
import { NoteDto } from '../commerce/dto';
import { AuditLog, Order, Product } from '../schemas';

@ApiTags('admin')
@StaffOnly()
export class AdminController {
  constructor(
    private readonly booking: BookingService,
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(AuditLog.name) private readonly audit: Model<AuditLog>,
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

  @Get('orders')
  @Can('bookings.read')
  async ordersList() {
    const orders = await this.orders.find().sort({ createdAt: -1 }).limit(100).lean();
    return orders.map((order) => ({
      id: String(order._id),
      reference: order.reference,
      email: order.email,
      status: order.status,
      totalMinor: order.totals.totalMinor,
      currency: order.currency,
      createdAt: (order as { createdAt?: Date }).createdAt,
    }));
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

  /** Refunds the whole amount, so it takes the right to refund (OQ4). */
  @Post('orders/:id/cancel')
  @Can('refunds.issue')
  async cancel(@Param('id') id: string, @Req() req: Request & { user: AuthUser }) {
    const result = await this.booking.cancel(id, { userId: req.user.sub, admin: true });
    await this.audit.create({
      actorId: req.user.sub,
      action: 'order.cancel',
      entityType: 'order',
      entityId: id,
      meta: result,
    });
    return result;
  }

  @Post('orders/:id/notes')
  @Can('bookings.write')
  async note(
    @Param('id') id: string,
    @Body() dto: NoteDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    const order = await this.orders.findById(id);
    if (!order) return { ok: false };
    order.notes.push({ at: new Date().toISOString(), text: dto.text, author: req.user.email });
    order.markModified('notes');
    await order.save();
    await this.audit.create({
      actorId: req.user.sub,
      action: 'order.note',
      entityType: 'order',
      entityId: id,
      meta: { text: dto.text },
    });
    return { ok: true };
  }

  @Get('audit')
  @Can('team.manage')
  auditList() {
    return this.audit.find().sort({ createdAt: -1 }).limit(50).lean();
  }
}
