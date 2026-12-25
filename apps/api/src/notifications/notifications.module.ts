import { Module } from '@nestjs/common';
import { MailService } from './mail.service';

/** One mailer for whoever sends. */
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class NotificationsModule {}
