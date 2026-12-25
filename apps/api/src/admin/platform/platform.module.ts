import { Global, Module } from '@nestjs/common';
import { StaffRepository } from './staff.repository';

/** What every admin module relies on, provided once. */
@Global()
@Module({
  providers: [StaffRepository],
  exports: [StaffRepository],
})
export class PlatformModule {}
