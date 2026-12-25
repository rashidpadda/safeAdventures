import { Body, Post, Req } from '@nestjs/common';
import {
  uploadRequestSchema,
  type UploadRequest,
  type UploadResponse,
} from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { AssetService } from './asset.service';

@AdminController('assets')
export class AssetsController {
  constructor(private readonly assets: AssetService) {}

  @Post()
  @Can('catalog.write')
  upload(
    @Body(new ZodPipe(uploadRequestSchema)) body: UploadRequest,
    @Req() request: StaffRequest,
  ): Promise<UploadResponse> {
    return this.assets.upload(body, request.staff);
  }
}
