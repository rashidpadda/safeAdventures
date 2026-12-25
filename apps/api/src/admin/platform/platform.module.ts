import { Global, Module } from '@nestjs/common';
import { AuditRepository } from './audit.repository';
import { AuditWriter } from './audit.writer';
import { MeController } from './me.controller';
import { StaffRepository } from './staff.repository';
import { TransactionRunner } from './transaction-runner';

/** What every admin module relies on, provided once. */
@Global()
@Module({
  controllers: [MeController],
  providers: [StaffRepository, TransactionRunner, AuditRepository, AuditWriter],
  exports: [StaffRepository, TransactionRunner, AuditWriter],
})
export class PlatformModule {}
