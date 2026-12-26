import { Module } from '@nestjs/common';
import { ClosureRepository } from './closure.repository';

/** Closed days (ADR 12), for the shop and the admin. */
@Module({
  providers: [ClosureRepository],
  exports: [ClosureRepository],
})
export class ClosureModule {}
