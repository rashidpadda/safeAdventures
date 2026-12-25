import { Global, Module } from '@nestjs/common';
import { MeController } from './me.controller';
import { StaffRepository } from './staff.repository';
import { TransactionRunner } from './transaction-runner';

/** What every admin module relies on, provided once. */
@Global()
@Module({
  controllers: [MeController],
  providers: [StaffRepository, TransactionRunner],
  exports: [StaffRepository, TransactionRunner],
})
export class PlatformModule {}
