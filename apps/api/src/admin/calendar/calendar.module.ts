import { Module } from '@nestjs/common';
import { ClosureModule } from '../../commerce/closures/closure.module';
import { OrderActionsModule } from '../../commerce/order-actions.module';
import { CalendarController } from './calendar.controller';
import { CalendarRepository } from './calendar.repository';
import { CalendarService } from './calendar.service';
import { ClosingRepository } from './closing.repository';
import { ClosingService } from './closing.service';
import { DayRepository } from './day.repository';
import { DayService } from './day.service';

/** A tour's departures by day. */
@Module({
  imports: [OrderActionsModule, ClosureModule],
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
