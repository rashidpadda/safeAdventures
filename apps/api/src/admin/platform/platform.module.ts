import { Global, Module } from '@nestjs/common';
import { MeController } from './me.controller';
import { StaffRepository } from './staff.repository';

/** What every admin module relies on, provided once. */
@Global()
@Module({
  controllers: [MeController],
  providers: [StaffRepository],
  exports: [StaffRepository],
})
export class PlatformModule {}
