import { Module } from '@nestjs/common';
import { OrderActionsModule } from '../../commerce/order-actions.module';
import { CalendarController } from './calendar.controller';
import { CalendarRepository } from './calendar.repository';
import { CalendarService } from './calendar.service';
import { ClosingRepository } from './closing.repository';
import { ClosingService } from './closing.service';
import { DayRepository } from './day.repository';
import { DayService } from './day.service';

/** A tour's departures by day. Registered in the app at the calendar cut-over (B50). */
@Module({
  imports: [OrderActionsModule],
  controllers: [CalendarController],
  providers: [
    CalendarRepository,
    CalendarService,
    DayRepository,
    DayService,
    ClosingRepository,
    ClosingService,
  ],
})
export class CalendarModule {}
