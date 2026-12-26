import { Injectable } from '@nestjs/common';
import type { AvailabilityDay, UpdateDayRequest } from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { OrderStateRepository } from '../../commerce/order-state.repository';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { CalendarRepository, type CalendarPackage } from './calendar.repository';
import { CalendarService } from './calendar.service';
import { DayRepository, type DayMarks } from './day.repository';
import { departureOf, onSaleDepartures, type Departure } from './departures';

type SlotChange = NonNullable<UpdateDayRequest['slots']>[number];

@Injectable()
export class DayService {
  constructor(
    private readonly calendar: CalendarService,
    private readonly tours: CalendarRepository,
    private readonly days: DayRepository,
    private readonly seats: OrderStateRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  /** All of a change or none of it; answers with the day as it then is. */
  async update(
    date: string,
    request: UpdateDayRequest,
    staff: StaffMember,
  ): Promise<AvailabilityDay> {
    await this.transactions.run((session) => this.apply(date, request, staff, session));
    const { productId } = request;
    const month = await this.calendar.month({ productId, month: date.slice(0, 7) });
    return month.find((day) => day.date === date)!;
  }

  private async apply(
    date: string,
    { productId, slots = [], ...marks }: UpdateDayRequest,
    staff: StaffMember,
    session: ClientSession,
  ): Promise<void> {
    if (!(await this.tours.hasTour(productId))) throw new DomainError(404, 'NOT_FOUND');
    const packages = await this.tours.packagesOf(productId);
    const onSale = onSaleDepartures(packages);
    const changed: Departure[] = [];
    for (const change of slots) {
      changed.push(await this.departureFor(date, change, packages, session));
    }
    await this.days.ensure(date, [...onSale, ...changed], session);
    for (const change of slots) await this.setFigures(date, change, session);
    if (hasMarks(marks)) await this.days.mark(date, onSale, marks, session);
    await this.audit.record(
      {
        actorId: staff.id,
        action: 'availability.update',
        entity: 'availability',
        entityId: `${productId}:${date}`,
        details: { ...marks, slots },
      },
      session,
    );
  }

  /** A time the package runs, or one it ran and that is still stored; anything else is unknown. */
  private async departureFor(
    date: string,
    { variantId, slot }: SlotChange,
    packages: CalendarPackage[],
    session: ClientSession,
  ): Promise<Departure> {
    const entry = packages.find((candidate) => String(candidate._id) === variantId);
    const isKnown =
      entry &&
      (entry.slots.includes(slot) || (await this.days.has({ variantId, date, slot }, session)));
    if (!isKnown) throw new DomainError(404, 'NOT_FOUND');
    return departureOf(entry, slot);
  }

  /** Holds are counted afresh: an expired one may still be in the stored figure. */
  private async setFigures(
    date: string,
    { variantId, slot, ...figures }: SlotChange,
    session: ClientSession,
  ): Promise<void> {
    const where = { variantId, date, slot };
    const held = await this.seats.activeQty(variantId, date, slot, session);
    await this.days.setHeld(where, held, session);
    if (!(await this.days.setFigures(where, figures, session))) {
      throw new DomainError(409, 'BELOW_TAKEN');
    }
  }
}

const hasMarks = (marks: DayMarks) => Object.values(marks).some((value) => value !== undefined);
