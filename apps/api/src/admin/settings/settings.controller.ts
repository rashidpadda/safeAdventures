import { Body, Get, Put, Req } from '@nestjs/common';
import { siteSaveSchema, type SiteDocument, type SiteSave } from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import type { StaffRequest } from '../platform/staff.guard';
import { ZodPipe } from '../platform/zod.pipe';
import { SettingsService } from './settings.service';

@AdminController('site')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @Can('settings.write')
  get(): Promise<SiteDocument> {
    return this.settings.get();
  }

  @Put()
  @Can('settings.write')
  save(
    @Body(new ZodPipe(siteSaveSchema)) body: SiteSave,
    @Req() request: StaffRequest,
  ): Promise<SiteDocument> {
    return this.settings.save(body, request.staff);
  }
}
