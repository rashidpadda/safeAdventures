import { Get, Query } from '@nestjs/common';
import {
  availabilityQuerySchema,
  type AvailabilityDay,
  type AvailabilityQuery,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import { ZodPipe } from '../platform/zod.pipe';
import { CalendarService } from './calendar.service';

@AdminController('availability')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @Get()
  @Can('catalog.write')
  month(
    @Query(new ZodPipe(availabilityQuerySchema)) query: AvailabilityQuery,
  ): Promise<AvailabilityDay[]> {
    return this.calendar.month(query);
  }
}
