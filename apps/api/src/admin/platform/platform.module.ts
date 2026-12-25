import { Global, Module } from '@nestjs/common';
import { AuditController } from './audit.controller';
import { AuditRepository } from './audit.repository';
import { AuditService } from './audit.service';
import { AuditWriter } from './audit.writer';
import { MeController } from './me.controller';
import { StaffRepository } from './staff.repository';
import { TransactionRunner } from './transaction-runner';

/** What every admin module relies on, provided once. */
@Global()
@Module({
  controllers: [MeController, AuditController],
  providers: [StaffRepository, TransactionRunner, AuditRepository, AuditService, AuditWriter],
  exports: [StaffRepository, TransactionRunner, AuditWriter, AuditRepository],
})
export class PlatformModule {}
