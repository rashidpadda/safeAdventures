import { Body, Controller, Get, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CatalogService } from '../catalog/catalog.service';
import { SearchQuery } from '../catalog/dto';
import { BlogService } from './blog.service';

class EmailDto {
  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['en', 'ar'])
  locale?: string;
}

class MessageDto {
  @ApiProperty()
  @IsIn(['contact', 'events'])
  kind: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  name: string;

  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty()
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  message: string;
}

class PartnerDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  companyName: string;

  @ApiProperty()
  @IsString()
  @MinLength(3)
  licenceNo: string;

  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsString()
  @MinLength(6)
  phone: string;

  @ApiProperty()
  @IsString()
  @MinLength(10)
  message: string;
}

@ApiTags('content')
@Controller()
export class ContentController {
  constructor(
    private readonly blog: BlogService,
    private readonly catalog: CatalogService,
  ) {}

  @Get('blog')
  posts() {
    return this.blog.list();
  }

  @Get('blog/:slug')
  async post(@Param('slug') slug: string) {
    const post = await this.blog.bySlug(slug);
    if (!post) throw new NotFoundException();
    return post;
  }

  @Get('search')
  async search(@Query() query: SearchQuery) {
    const [products, categories, posts] = await Promise.all([
      this.catalog.listProducts({ q: query.q, pageSize: 5 }),
      this.catalog.listCategories(),
      this.blog.search(query.q),
    ]);
    const needle = query.q.toLowerCase();
    return {
      products: products.items.map((item) => ({
        slug: item.slug,
        title: item.title,
        categorySlug: item.categorySlug,
        cityName: item.cityName,
      })),
      categories: (await categories)
        .filter(
          (category) =>
            category.name.en.toLowerCase().includes(needle) || category.name.ar.includes(query.q),
        )
        .slice(0, 5)
        .map((category) => ({ slug: category.slug, name: category.name })),
      posts,
    };
  }

  @Post('newsletter')
  subscribe(@Body() dto: EmailDto) {
    return this.blog.subscribe(dto.email, dto.locale ?? 'en');
  }

  @Post('contact')
  contact(@Body() dto: MessageDto) {
    return this.blog.contact(dto);
  }

  @Post('partners/apply')
  apply(@Body() dto: PartnerDto) {
    return this.blog.applyPartner(dto);
  }
}
