import { Injectable } from '@nestjs/common';
import type { OrderNoteRequest, OrderNoteResponse } from '@safeadventures/shared';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { OrderChangesRepository } from './order-changes.repository';

@Injectable()
export class OrderChangesService {
  constructor(
    private readonly repository: OrderChangesRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  async addNote(
    orderId: string,
    { text }: OrderNoteRequest,
    staff: StaffMember,
  ): Promise<OrderNoteResponse> {
    const note = { at: new Date().toISOString(), text, author: staff.email };
    await this.transactions.run(async (session) => {
      if (!(await this.repository.addNote(orderId, note, session))) {
        throw new DomainError(404, 'NOT_FOUND');
      }
      // The text stays on the booking: it may name the guest.
      await this.audit.record(
        { actorId: staff.id, action: 'order.note', entity: 'order', entityId: orderId },
        session,
      );
    });
    return { ok: true };
  }
}
