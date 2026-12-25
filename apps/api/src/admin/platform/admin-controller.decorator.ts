import { applyDecorators, Controller, SetMetadata, UseGuards } from '@nestjs/common';
import type { Permission } from '@safeadventures/shared';
import { CrossSiteGuard } from './cross-site.guard';
import { ANY_STAFF, PERMISSION_KEY, StaffGuard } from './staff.guard';

/** The permission a handler needs. Without it the staff guard refuses everyone. */
export const Can = (permission: Permission) => SetMetadata(PERMISSION_KEY, permission);

/** Open to every active staff member. */
export const AnyStaff = () => SetMetadata(PERMISSION_KEY, ANY_STAFF);

/** A controller under `/v1/admin`: staff only, and no writes started by another site. */
export const AdminController = (path = '') =>
  applyDecorators(
    Controller(path ? `admin/${path}` : 'admin'),
    UseGuards(CrossSiteGuard, StaffGuard),
  );
