import { Get } from '@nestjs/common';
import type { ServiceOption } from '@safeadventures/shared';
import { AdminController, Can } from '../platform/admin-controller.decorator';
import { ProductRepository } from './product.repository';

@AdminController('catalog/services')
export class ServicesController {
  constructor(private readonly repository: ProductRepository) {}

  @Get()
  @Can('catalog.write')
  async list(): Promise<ServiceOption[]> {
    const rows = await this.repository.services();
    return rows.map(({ slug, name }) => ({ slug, name: { en: name.en, ar: name.ar ?? '' } }));
  }
}
