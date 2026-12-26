import { Module } from '@nestjs/common';
import { NotificationsModule } from '../../notifications/notifications.module';
import { TeamController } from './team.controller';
import { TeamRepository } from './team.repository';
import { TeamService } from './team.service';

/** The staff team. Registered in the app at the team cut-over (B45). */
@Module({
  imports: [NotificationsModule],
  controllers: [TeamController],
  providers: [TeamRepository, TeamService],
})
export class TeamModule {}
