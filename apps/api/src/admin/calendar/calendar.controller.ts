import { Body, Get, Param, Post, Put, Query, Req } from '@nestjs/common';
import {
  availabilityQuerySchema,
  closeDaysRequestSchema,
  closePreviewQuerySchema,
  isoDateSchema,
  updateDayRequestSchema,
  type AvailabilityDay,
  type AvailabilityQuery,
  type CloseDaysRequest,
  type CloseDaysResponse,
  type ClosePreviewQuery,
  type UpdateDayRequest,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { CalendarService } from './calendar.service';
import { ClosingService } from './closing.service';
import { DayService } from './day.service';

@AdminController('availability')
export class CalendarController {
  constructor(
    private readonly calendar: CalendarService,
    private readonly days: DayService,
    private readonly closings: ClosingService,
  ) {}

  @Get()
  @Can('catalog.write')
  month(
    @Query(new ZodPipe(availabilityQuerySchema)) query: AvailabilityQuery,
  ): Promise<AvailabilityDay[]> {
    return this.calendar.month(query);
  }

  @Get('close-preview')
  @Can('catalog.write')
  previewClose(
    @Query(new ZodPipe(closePreviewQuerySchema)) query: ClosePreviewQuery,
  ): Promise<CloseDaysResponse> {
    return this.closings.preview(query);
  }

  @Post('close')
  @Can('catalog.write')
  close(
    @Body(new ZodPipe(closeDaysRequestSchema)) body: CloseDaysRequest,
    @Req() request: StaffRequest,
  ): Promise<CloseDaysResponse> {
    return this.closings.close(body, request.staff);
  }

  @Put(':date')
  @Can('catalog.write')
  updateDay(
    @Param('date', new ZodPipe(isoDateSchema)) date: string,
    @Body(new ZodPipe(updateDayRequestSchema)) body: UpdateDayRequest,
    @Req() request: StaffRequest,
  ): Promise<AvailabilityDay> {
    return this.days.update(date, body, request.staff);
  }
}
