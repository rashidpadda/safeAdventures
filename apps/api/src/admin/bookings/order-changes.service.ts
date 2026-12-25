import { Injectable } from '@nestjs/common';
import type {
  OrderNoteRequest,
  OrderNoteResponse,
  PickupRequest,
  PickupResponse,
} from '@safeadventures/shared';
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

  async setPickup(
    orderId: string,
    { pickup, requests, updatedAt }: PickupRequest,
    staff: StaffMember,
  ): Promise<PickupResponse> {
    const after = { pickup, requests };
    return this.transactions.run(async (session) => {
      const before = await this.repository.pickupOf(orderId, session);
      if (!before) throw new DomainError(404, 'NOT_FOUND');
      const version = await this.repository.setPickup(orderId, after, new Date(updatedAt), session);
      if (!version) throw new DomainError(409, 'VERSION_CONFLICT');
      await this.audit.record(
        {
          actorId: staff.id,
          action: 'order.pickup',
          entity: 'order',
          entityId: orderId,
          details: { before, after },
        },
        session,
      );
      return { ...after, updatedAt: version.toISOString() };
    });
  }
}
