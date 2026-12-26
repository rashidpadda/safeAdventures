import { Module } from '@nestjs/common';
import { AccountKeysRepository } from './account-keys.repository';
import { AccountKeysService } from './account-keys.service';
import { CustomerRepository } from './customer.repository';
import { CustomerService } from './customer.service';
import { CustomersController } from './customers.controller';

/** The people who have booked or signed up. */
@Module({
  controllers: [CustomersController],
  providers: [CustomerRepository, CustomerService, AccountKeysRepository, AccountKeysService],
})
export class CustomersModule {}
