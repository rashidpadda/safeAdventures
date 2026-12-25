import { Get, Req } from '@nestjs/common';
import type { Me } from '@safeadventures/shared';
import { AdminController, AnyStaff } from './admin-controller.decorator';
import { toMe } from './me.mapper';
import type { StaffRequest } from './staff.guard';

@AdminController()
export class MeController {
  @Get('me')
  @AnyStaff()
  me(@Req() request: StaffRequest): Me {
    return toMe(request.staff);
  }
}
