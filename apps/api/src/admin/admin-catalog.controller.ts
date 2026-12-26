import { Delete, Get, NotFoundException, Param, Patch, Post, Put, Req } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import { mergeSiteSettings, type SiteSettings } from '@safeadventures/shared';
import type { Request } from 'express';
import { isValidObjectId, Model } from 'mongoose';
import type { AuthUser } from '../auth/auth.guard';
import { bool, fail, int, loc, slugOrEmpty, str, type Body, SLUG } from './settings/input-fields';
import { siteSettingsFrom } from './settings/site-input';
import { AdminController as StaffOnly, Can } from './platform/admin-controller.decorator';
import { AuditLog, BlogPost, Category, SiteSetting } from '../schemas';

type AdminRequest = Request & { user: AuthUser };

function idOf(doc: { _id: unknown }): string {
  return String(doc._id);
}

/** Admin editing for services, site settings and journal articles. */
@ApiTags('admin')
@StaffOnly()
export class AdminCatalogController {
  constructor(
    @InjectModel(Category.name) private readonly categories: Model<Category>,
    @InjectModel(SiteSetting.name) private readonly settings: Model<SiteSetting>,
    @InjectModel(AuditLog.name) private readonly audit: Model<AuditLog>,
    @InjectModel(BlogPost.name) private readonly posts: Model<BlogPost>,
  ) {}

  private log(req: AdminRequest, action: string, entityType: string, entityId: string, meta = {}) {
    return this.audit.create({ actorId: req.user.sub, action, entityType, entityId, meta });
  }

  // ---------- Services (categories) ----------

  @Get('catalog/categories')
  @Can('catalog.write')
  listCategories() {
    return this.categories.find().sort({ order: 1 }).lean();
  }

  @Patch('catalog/categories/:id')
  @Can('catalog.write')
  async updateCategory(@Param('id') id: string, @Req() req: AdminRequest) {
    // Validated field by field below; the global DTO pipe does not know these shapes.
    const body = (req.body ?? {}) as Body;
    if (!isValidObjectId(id)) throw new NotFoundException('Service not found');
    const category = await this.categories.findById(id);
    if (!category) throw new NotFoundException('Service not found');
    if ('name' in body) category.name = loc(body.name, 'Service name', 80, true);
    if ('description' in body) category.description = loc(body.description, 'Description', 600);
    if ('enabled' in body) category.enabled = bool(body.enabled, 'Enabled');
    if ('order' in body) category.order = int(body.order, 'Order', 0, 999);
    await category.save();
    await this.log(req, 'category.update', 'category', id, { fields: Object.keys(body) });
    return category.toObject();
  }

  // ---------- Site settings ----------

  @Get('site')
  @Can('settings.write')
  async getSite(): Promise<SiteSettings> {
    const row = await this.settings.findOne({ key: 'site' }).lean();
    return mergeSiteSettings(row?.data as Partial<SiteSettings> | undefined);
  }

  @Put('site')
  @Can('settings.write')
  async putSite(@Req() req: AdminRequest): Promise<SiteSettings> {
    // Validated field by field below; the global DTO pipe does not know these shapes.
    // Validated field by field; the global DTO pipe does not know these shapes.
    const data = siteSettingsFrom((req.body ?? {}) as Body);
    await this.settings.updateOne({ key: 'site' }, { $set: { data } }, { upsert: true });
    await this.log(req, 'site.update', 'site', 'site');
    return data;
  }

  // ---------- Journal ----------

  @Get('posts')
  @Can('content.write')
  listPosts() {
    return this.posts.find().sort({ publishedAt: -1 }).lean();
  }

  private postFields(body: Body) {
    const publishedAt = str(body.publishedAt, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(publishedAt)) fail('Publish date must look like 2026-12-31');
    const related = Array.isArray(body.relatedProductSlugs) ? body.relatedProductSlugs : [];
    return {
      title: loc(body.title, 'Title', 160, true),
      excerpt: loc(body.excerpt, 'Summary', 400, true),
      body: loc(body.body, 'Article text', 20000, true),
      category: loc(body.category ?? { en: '', ar: '' }, 'Category', 60),
      publishedAt,
      relatedProductSlugs: related
        .slice(0, 6)
        .map((slug) => slugOrEmpty(slug, 'Related product'))
        .filter(Boolean),
    };
  }

  @Post('posts')
  @Can('content.write')
  async createPost(@Req() req: AdminRequest) {
    const body = (req.body ?? {}) as Body;
    const slug = str(body.slug, 120);
    if (!SLUG.test(slug)) fail('Web address must use lowercase letters, numbers and dashes');
    if (await this.posts.exists({ slug })) fail('Another article already uses that web address');
    const post = await this.posts.create({ slug, ...this.postFields(body) });
    await this.log(req, 'post.create', 'post', idOf(post));
    return post.toObject();
  }

  @Patch('posts/:id')
  @Can('content.write')
  async updatePost(@Param('id') id: string, @Req() req: AdminRequest) {
    if (!isValidObjectId(id)) throw new NotFoundException();
    const post = await this.posts.findByIdAndUpdate(
      id,
      { $set: this.postFields((req.body ?? {}) as Body) },
      { new: true },
    );
    if (!post) throw new NotFoundException();
    await this.log(req, 'post.update', 'post', id);
    return post.toObject();
  }

  @Delete('posts/:id')
  @Can('content.write')
  async deletePost(@Param('id') id: string, @Req() req: AdminRequest) {
    if (!isValidObjectId(id)) throw new NotFoundException();
    const result = await this.posts.deleteOne({ _id: id });
    if (!result.deletedCount) throw new NotFoundException();
    await this.log(req, 'post.delete', 'post', id);
    return { ok: true };
  }
}
