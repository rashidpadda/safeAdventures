import { Body, Get, Param, Patch, Post, Req } from '@nestjs/common';
import {
  inviteRequestSchema,
  updateMemberRequestSchema,
  type InvitedMember,
  type InviteRequest,
  type TeamMember,
  type UpdateMemberRequest,
} from '@safeadventures/shared';
import { StrictLimit } from '../../common/strict-limit.decorator';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { TeamService } from './team.service';

@AdminController('team')
export class TeamController {
  constructor(private readonly team: TeamService) {}

  @Get()
  @Can('team.manage')
  list(): Promise<TeamMember[]> {
    return this.team.list();
  }

  /** Each call mails someone, so it has the lower limit. */
  @Post('invite')
  @Can('team.manage')
  @StrictLimit(10)
  invite(
    @Body(new ZodPipe(inviteRequestSchema)) body: InviteRequest,
    @Req() request: StaffRequest,
  ): Promise<InvitedMember> {
    return this.team.invite(body, request.staff);
  }

  @Patch(':memberId')
  @Can('team.manage')
  update(
    @Param('memberId') memberId: string,
    @Body(new ZodPipe(updateMemberRequestSchema)) body: UpdateMemberRequest,
    @Req() request: StaffRequest,
  ): Promise<TeamMember> {
    return this.team.update(memberId, body, request.staff);
  }
}
