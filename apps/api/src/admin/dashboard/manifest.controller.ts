import { Get, Param } from '@nestjs/common';
import { isoDateSchema, type Manifest } from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import { ZodPipe } from '../platform/zod.pipe';
import { ManifestService } from './manifest.service';

/** The one availability route the dashboard needs; the calendar's others come with it. */
@AdminController('availability')
export class ManifestController {
  constructor(private readonly manifests: ManifestService) {}

  @Get(':date/manifest')
  @Can('bookings.read')
  manifest(@Param('date', new ZodPipe(isoDateSchema)) date: string): Promise<Manifest> {
    return this.manifests.manifest(date);
  }
}
