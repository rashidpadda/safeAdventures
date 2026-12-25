import { Body, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import {
  cancelOrderRequestSchema,
  orderListQuerySchema,
  orderNoteRequestSchema,
  pickupRequestSchema,
  type PickupRequest,
  type PickupResponse,
  type OrderNoteRequest,
  type OrderNoteResponse,
  type CancelOrderRequest,
  type CancelOrderResponse,
  type OrderDetail,
  type OrderList,
  type OrderListQuery,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { OrderCancelService } from './order-cancel.service';
import { OrderChangesService } from './order-changes.service';
import { OrderDetailService } from './order-detail.service';
import { OrderListService } from './order-list.service';

@AdminController('orders')
export class OrdersController {
  constructor(
    private readonly lists: OrderListService,
    private readonly details: OrderDetailService,
    private readonly cancellations: OrderCancelService,
    private readonly changes: OrderChangesService,
  ) {}

  @Get()
  @Can('bookings.read')
  list(@Query(new ZodPipe(orderListQuerySchema)) query: OrderListQuery): Promise<OrderList> {
    return this.lists.list(query);
  }

  /** Keep last among the GETs: a fixed path such as `export.csv` must be declared before it. */
  @Get(':id')
  @Can('bookings.read')
  detail(@Param('id') id: string): Promise<OrderDetail> {
    return this.details.detail(id);
  }

  /** Money going back also needs `refunds.issue`; the service checks it against the amount. */
  @Post(':id/cancel')
  @Can('bookings.write')
  cancel(
    @Param('id') id: string,
    @Body(new ZodPipe(cancelOrderRequestSchema)) body: CancelOrderRequest,
    @Req() request: StaffRequest,
  ): Promise<CancelOrderResponse> {
    return this.cancellations.cancel(id, body, request.staff);
  }

  @Post(':id/notes')
  @Can('bookings.write')
  addNote(
    @Param('id') id: string,
    @Body(new ZodPipe(orderNoteRequestSchema)) body: OrderNoteRequest,
    @Req() request: StaffRequest,
  ): Promise<OrderNoteResponse> {
    return this.changes.addNote(id, body, request.staff);
  }

  @Patch(':id/pickup')
  @Can('bookings.write')
  setPickup(
    @Param('id') id: string,
    @Body(new ZodPipe(pickupRequestSchema)) body: PickupRequest,
    @Req() request: StaffRequest,
  ): Promise<PickupResponse> {
    return this.changes.setPickup(id, body, request.staff);
  }
}
