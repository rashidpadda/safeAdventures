import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CatalogService } from './catalog.service';
import { AvailabilityQuery, ListProductsQuery } from './dto';

@ApiTags('catalog')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('categories')
  categories() {
    return this.catalog.listEnabledCategories();
  }

  @Get('cities')
  cities() {
    return this.catalog.listCities();
  }

  @Get('products')
  products(@Query() query: ListProductsQuery) {
    return this.catalog.listProducts(query);
  }

  @Get('products/:slug')
  product(@Param('slug') slug: string) {
    return this.catalog.getBySlug(slug);
  }

  @Get('products/:id/availability')
  availability(@Param('id') id: string, @Query() query: AvailabilityQuery) {
    return this.catalog.availability(id, query);
  }
}
