import { Body, Get, Param, Put, Query, Req } from '@nestjs/common';
import {
  availabilityQuerySchema,
  isoDateSchema,
  updateDayRequestSchema,
  type AvailabilityDay,
  type AvailabilityQuery,
  type UpdateDayRequest,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { CalendarService } from './calendar.service';
import { DayService } from './day.service';

@AdminController('availability')
export class CalendarController {
  constructor(
    private readonly calendar: CalendarService,
    private readonly days: DayService,
  ) {}

  @Get()
  @Can('catalog.write')
  month(
    @Query(new ZodPipe(availabilityQuerySchema)) query: AvailabilityQuery,
  ): Promise<AvailabilityDay[]> {
    return this.calendar.month(query);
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
