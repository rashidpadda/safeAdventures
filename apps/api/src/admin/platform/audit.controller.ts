import { Get, Query } from '@nestjs/common';
import {
  auditListQuerySchema,
  type AuditEntry,
  type AuditListQuery,
  type Page,
} from '@safeadventures/shared';
import { AdminController, Can } from './admin-controller.decorator';
import { AuditService } from './audit.service';
import { ZodPipe } from './zod.pipe';

@AdminController('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @Can('team.manage')
  list(@Query(new ZodPipe(auditListQuerySchema)) query: AuditListQuery): Promise<Page<AuditEntry>> {
    return this.audit.list(query);
  }
}
