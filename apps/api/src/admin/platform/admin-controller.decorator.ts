import { applyDecorators, Controller, SetMetadata, UseGuards } from '@nestjs/common';
import type { Permission } from '@safeadventures/shared';
import { PERMISSION_KEY, StaffGuard } from './staff.guard';

/** The permission a handler needs. Without it the staff guard refuses everyone. */
export const Can = (permission: Permission) => SetMetadata(PERMISSION_KEY, permission);

/** A controller under `/v1/admin`, open to staff only. */
export const AdminController = (path = '') =>
  applyDecorators(Controller(path ? `admin/${path}` : 'admin'), UseGuards(StaffGuard));
