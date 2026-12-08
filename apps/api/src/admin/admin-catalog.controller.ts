import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import {
  HOME_SECTIONS,
  mergeSiteSettings,
  variantBasePrice,
  type SiteSettings,
} from '@safeadventures/shared';
import type { Request } from 'express';
import { isValidObjectId, Model } from 'mongoose';
import { AuthUser, JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guard';
import {
  Addon,
  Asset,
  AuditLog,
  Category,
  Inventory,
  Product,
  SiteSetting,
  Variant,
} from '../schemas';
import { SeedService } from '../seed/seed.service';

type Localized = { en: string; ar: string };
type Body = Record<string, unknown>;
type AdminRequest = Request & { user: AuthUser };

const BADGES = ['bestseller', 'top_rated', 'free_cancellation'];
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLOT = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

function fail(message: string): never {
  throw new BadRequestException(message);
}

function str(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function loc(value: unknown, field: string, max = 4000, required = false): Localized {
  if (!value || typeof value !== 'object') fail(`${field} must have en and ar text`);
  const item = value as Record<string, unknown>;
  const result = { en: str(item.en, max), ar: str(item.ar, max) };
  if (required && !result.en) fail(`${field} needs English text`);
  return result;
}

function locList(value: unknown, field: string): Localized[] {
  if (!Array.isArray(value)) fail(`${field} must be a list`);
  return value
    .slice(0, 40)
    .map((item) => loc(item, field, 600))
    .filter((item) => item.en || item.ar);
}

function int(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max)
    fail(`${field} must be a whole number from ${min} to ${max}`);
  return value;
}

function bool(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') fail(`${field} must be true or false`);
  return value;
}

function imageKey(value: unknown): string {
  const key = str(value, 500);
  if (
    /^[a-z0-9-]+$/.test(key) ||
    /^\/v1\/assets\/[a-f0-9]{24}$/.test(key) ||
    /^https:\/\//.test(key)
  )
    return key;
  fail('image must be a library photo, an uploaded photo, or an https link');
}

function idOf(doc: { _id: unknown }): string {
  return String(doc._id);
}

function today(): string {
  return new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Admin editing for products, prices, services, site settings, and photos. */
@ApiTags('admin')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminCatalogController {
  constructor(
    private readonly seed: SeedService,
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(Variant.name) private readonly variants: Model<Variant>,
    @InjectModel(Addon.name) private readonly addons: Model<Addon>,
    @InjectModel(Category.name) private readonly categories: Model<Category>,
    @InjectModel(Inventory.name) private readonly inventory: Model<Inventory>,
    @InjectModel(SiteSetting.name) private readonly settings: Model<SiteSetting>,
    @InjectModel(Asset.name) private readonly assets: Model<Asset>,
    @InjectModel(AuditLog.name) private readonly audit: Model<AuditLog>,
  ) {}

  private log(req: AdminRequest, action: string, entityType: string, entityId: string, meta = {}) {
    return this.audit.create({ actorId: req.user.sub, action, entityType, entityId, meta });
  }

  // ---------- Products ----------

  @Get('catalog/products')
  async listProducts() {
    const rows = await this.products.find({ deletedAt: null }).sort({ order: 1 }).lean();
    const ids = rows.map(idOf);
    const [variants, addons] = await Promise.all([
      this.variants.find({ productId: { $in: ids } }).lean(),
      this.addons.find({ productId: { $in: ids } }).lean(),
    ]);
    return rows.map((row) => this.editable(row, variants, addons));
  }

  @Get('catalog/products/:id')
  async getProduct(@Param('id') id: string) {
    const row = await this.findProduct(id);
    const [variants, addons] = await Promise.all([
      this.variants.find({ productId: id }).lean(),
      this.addons.find({ productId: id }).lean(),
    ]);
    return this.editable(row.toObject(), variants, addons);
  }

  @Patch('catalog/products/:id')
  async updateProduct(@Param('id') id: string, @Req() req: AdminRequest) {
    // Validated field by field below; the global DTO pipe does not know these shapes.
    const body = (req.body ?? {}) as Body;
    const product = await this.findProduct(id);
    const changed: string[] = [];

    if ('title' in body) product.title = loc(body.title, 'Title', 200, true);
    if ('summary' in body) product.summary = loc(body.summary, 'Summary', 600);
    if ('description' in body) product.description = loc(body.description, 'Description');
    for (const field of ['highlights', 'inclusions', 'exclusions', 'importantInfo'] as const) {
      if (field in body) product[field] = locList(body[field], field);
    }
    if ('status' in body) {
      if (body.status !== 'published' && body.status !== 'hidden')
        fail('status must be published or hidden');
      product.status = body.status;
    }
    if ('order' in body) product.order = int(body.order, 'Order', 0, 9999);
    if ('durationMinutes' in body)
      product.durationMinutes = int(body.durationMinutes, 'Duration', 15, 1440);
    if ('imageKey' in body) product.imageKey = imageKey(body.imageKey);
    if ('badges' in body) {
      if (!Array.isArray(body.badges)) fail('badges must be a list');
      product.badges = BADGES.filter((badge) => (body.badges as unknown[]).includes(badge));
    }
    if ('slug' in body) {
      const slug = str(body.slug, 80);
      if (!SLUG.test(slug)) fail('Web address may use lowercase letters, numbers, and dashes');
      if (slug !== product.slug && (await this.products.exists({ slug })))
        fail('Another product already uses that web address');
      product.slug = slug;
    }
    if ('categorySlug' in body) {
      const category = await this.categories.findOne({ slug: str(body.categorySlug, 80) }).lean();
      if (!category) fail('Unknown service');
      product.categorySlug = category.slug;
      product.categoryId = idOf(category);
    }
    if ('featured' in body) {
      const featured = bool(body.featured, 'Featured');
      const category = await this.categories.findById(product.categoryId).lean();
      product.featuredGroup = featured ? category?.group : undefined;
    }
    if ('vehicle' in body && product.vehicle) {
      const vehicle = body.vehicle as Record<string, unknown>;
      product.vehicle = {
        ...product.vehicle,
        model: loc(vehicle.model, 'Car model', 120, true),
        className: loc(vehicle.className, 'Car class', 80, true),
        seats: int(vehicle.seats, 'Seats', 1, 60),
        luggage: int(vehicle.luggage, 'Bags', 0, 60),
      };
      product.markModified('vehicle');
    }

    if ('variants' in body) {
      if (!Array.isArray(body.variants)) fail('variants must be a list');
      for (const input of body.variants as Body[]) await this.updateVariant(id, input);
      changed.push('variants');
    }
    if ('addons' in body) {
      if (!Array.isArray(body.addons)) fail('addons must be a list');
      await this.updateAddons(id, body.addons as Body[]);
      changed.push('addons');
    }

    const variants = await this.variants.find({ productId: id }).lean();
    if (variants.length)
      product.fromPriceMinor = Math.min(...variants.map((variant) => variantBasePrice(variant)));
    await product.save();
    await this.log(req, 'product.update', 'product', id, {
      fields: [
        ...Object.keys(body).filter((key) => !['variants', 'addons'].includes(key)),
        ...changed,
      ],
    });
    return this.getProduct(id);
  }

  private async updateVariant(productId: string, input: Body) {
    const variant = await this.variants.findOne({ _id: str(input.id, 40), productId });
    if (!variant) fail('Unknown package');
    if ('name' in input) variant.name = loc(input.name, 'Package name', 120, true);
    if ('prices' in input) {
      const prices = input.prices as Record<string, unknown>;
      if (!prices || typeof prices !== 'object') fail('prices must be an object');
      variant.priceRules = variant.priceRules.map((rule) =>
        rule.priority === 0 && rule.paxType in prices
          ? { ...rule, amountMinor: int(prices[rule.paxType], 'Price', 0, 100_000_000) }
          : rule,
      );
      variant.markModified('priceRules');
    }
    if ('capacity' in input) variant.capacity = int(input.capacity, 'Capacity', 1, 1000);
    if ('minPax' in input) variant.minPax = int(input.minPax, 'Minimum guests', 1, 200);
    if ('maxPax' in input) variant.maxPax = int(input.maxPax, 'Maximum guests', 1, 200);
    if (variant.maxPax < variant.minPax) fail('Maximum guests must not be below the minimum');
    if ('slots' in input) {
      if (!Array.isArray(input.slots)) fail('slots must be a list');
      const slots = [...new Set((input.slots as unknown[]).map((slot) => str(slot, 5)))].sort();
      if (!slots.length || slots.length > 48 || slots.some((slot) => !SLOT.test(slot)))
        fail('Times must look like 08:00, with at least one time');
      variant.slots = slots;
    }
    await variant.save();
    // Keep bookable inventory in step: new times and capacity apply from today.
    await this.seed.ensureInventory(variant);
    const removed = {
      variantId: idOf(variant),
      slot: { $nin: variant.slots },
      date: { $gte: today() },
    };
    await this.inventory.deleteMany({ ...removed, booked: 0, held: 0 });
    await this.inventory.updateMany(removed, { $set: { blocked: true } });
  }

  private async updateAddons(productId: string, inputs: Body[]) {
    for (const input of inputs) {
      const id = str(input.id, 40);
      if (id && input.remove === true) {
        await this.addons.deleteOne({ _id: id, productId });
        continue;
      }
      const fields = {
        name: loc(input.name, 'Extra name', 160, true),
        priceMinor: int(input.priceMinor, 'Extra price', 0, 100_000_000),
        perPax: 'perPax' in input ? bool(input.perPax, 'Per guest') : false,
        maxQty: 'maxQty' in input ? int(input.maxQty, 'Maximum quantity', 1, 50) : 1,
      };
      if (id) {
        const result = await this.addons.updateOne({ _id: id, productId }, { $set: fields });
        if (!result.matchedCount) fail('Unknown extra');
      } else {
        const slug =
          fields.name.en
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'extra';
        const taken = await this.addons.exists({ productId, slug });
        await this.addons.create({
          ...fields,
          productId,
          slug: taken ? `${slug}-${Date.now().toString(36)}` : slug,
        });
      }
    }
  }

  @Post('catalog/products/:id/duplicate')
  async duplicate(@Param('id') id: string, @Req() req: AdminRequest) {
    const source = (await this.findProduct(id)).toObject();
    let slug = `${source.slug}-copy`;
    for (let n = 2; await this.products.exists({ slug }); n += 1) slug = `${source.slug}-copy-${n}`;
    const { _id, ...rest } = source as typeof source & { _id: unknown };
    void _id;
    const created = await this.products.create({
      ...rest,
      createdAt: undefined,
      updatedAt: undefined,
      slug,
      title: { en: `${source.title.en} (copy)`, ar: `${source.title.ar} (نسخة)` },
      status: 'hidden',
      order: source.order + 1,
    });
    const newId = idOf(created);
    for (const variant of await this.variants.find({ productId: id }).lean()) {
      const { _id: variantId, ...fields } = variant as typeof variant & { _id: unknown };
      void variantId;
      const doc = await this.variants.create({
        ...fields,
        createdAt: undefined,
        updatedAt: undefined,
        productId: newId,
      });
      await this.seed.ensureInventory(doc);
    }
    const addons = await this.addons.find({ productId: id }).lean();
    if (addons.length)
      await this.addons.insertMany(
        addons.map(({ _id, ...fields }) => {
          void _id;
          return { ...fields, createdAt: undefined, updatedAt: undefined, productId: newId };
        }),
      );
    await this.log(req, 'product.duplicate', 'product', newId, { from: id });
    return this.getProduct(newId);
  }

  @Delete('catalog/products/:id')
  async remove(@Param('id') id: string, @Req() req: AdminRequest) {
    const product = await this.findProduct(id);
    product.deletedAt = new Date();
    product.status = 'archived';
    await product.save();
    await this.log(req, 'product.delete', 'product', id);
    return { ok: true };
  }

  private async findProduct(id: string) {
    if (!isValidObjectId(id)) throw new NotFoundException('Product not found');
    const product = await this.products.findOne({ _id: id, deletedAt: null });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  private editable(
    row: Product & { _id: unknown },
    variants: (Variant & { _id: unknown })[],
    addons: (Addon & { _id: unknown })[],
  ) {
    const id = idOf(row);
    return {
      id,
      slug: row.slug,
      type: row.type,
      categorySlug: row.categorySlug,
      status: row.status,
      order: row.order,
      featured: Boolean(row.featuredGroup),
      title: row.title,
      summary: row.summary,
      description: row.description,
      highlights: row.highlights,
      inclusions: row.inclusions,
      exclusions: row.exclusions,
      importantInfo: row.importantInfo,
      badges: row.badges,
      imageKey: row.imageKey,
      durationMinutes: row.durationMinutes,
      fromPriceMinor: row.fromPriceMinor,
      vehicle: row.vehicle
        ? {
            model: row.vehicle.model,
            className: row.vehicle.className,
            seats: row.vehicle.seats,
            luggage: row.vehicle.luggage,
          }
        : null,
      variants: variants
        .filter((variant) => variant.productId === id)
        .map((variant) => ({
          id: idOf(variant),
          slug: variant.slug,
          name: variant.name,
          kind: variant.kind,
          minPax: variant.minPax,
          maxPax: variant.maxPax,
          capacity: variant.capacity,
          slots: variant.slots,
          prices: Object.fromEntries(
            variant.priceRules
              .filter((rule) => rule.priority === 0)
              .map((rule) => [rule.paxType, rule.amountMinor]),
          ),
        })),
      addons: addons
        .filter((addon) => addon.productId === id)
        .map((addon) => ({
          id: idOf(addon),
          slug: addon.slug,
          name: addon.name,
          priceMinor: addon.priceMinor,
          perPax: addon.perPax,
          maxQty: addon.maxQty,
        })),
    };
  }

  // ---------- Services (categories) ----------

  @Get('catalog/categories')
  listCategories() {
    return this.categories.find().sort({ order: 1 }).lean();
  }

  @Patch('catalog/categories/:id')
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
  async getSite(): Promise<SiteSettings> {
    const row = await this.settings.findOne({ key: 'site' }).lean();
    return mergeSiteSettings(row?.data as Partial<SiteSettings> | undefined);
  }

  @Put('site')
  async putSite(@Req() req: AdminRequest): Promise<SiteSettings> {
    // Validated field by field below; the global DTO pipe does not know these shapes.
    const body = (req.body ?? {}) as Body;
    const contact = (body.contact ?? {}) as Body;
    const whatsapp = str(contact.whatsapp, 20).replace(/\D/g, '');
    if (whatsapp && (whatsapp.length < 8 || whatsapp.length > 15))
      fail('WhatsApp number needs the country code and 8 to 15 digits');
    const email = str(contact.email, 120);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Email address looks wrong');
    const announcement = (body.announcement ?? {}) as Body;
    const hero = (body.hero ?? {}) as Body;
    const sections = (body.sections ?? {}) as Body;
    const data: SiteSettings = mergeSiteSettings({
      contact: {
        phone: str(contact.phone, 40),
        whatsapp,
        email,
        address: loc(contact.address ?? { en: '', ar: '' }, 'Address', 200),
      },
      announcement: {
        enabled: announcement.enabled !== false,
        text: loc(announcement.text ?? { en: '', ar: '' }, 'Announcement', 300),
      },
      hero: {
        kicker: loc(hero.kicker ?? { en: '', ar: '' }, 'Hero kicker', 120),
        title: loc(hero.title ?? { en: '', ar: '' }, 'Hero title', 200),
        body: loc(hero.body ?? { en: '', ar: '' }, 'Hero text', 600),
      },
      sections: Object.fromEntries(
        HOME_SECTIONS.map((key) => [key, sections[key] !== false]),
      ) as SiteSettings['sections'],
    });
    await this.settings.updateOne({ key: 'site' }, { $set: { data } }, { upsert: true });
    await this.log(req, 'site.update', 'site', 'site');
    return data;
  }

  // ---------- Photos ----------

  @Post('assets')
  async upload(@Req() req: AdminRequest) {
    // Validated field by field below; the global DTO pipe does not know these shapes.
    const body = (req.body ?? {}) as Body;
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
      str(body.dataUrl, 6_000_000),
    );
    if (!match) fail('Upload a JPEG, PNG, or WebP photo');
    const data = Buffer.from(match[2]!, 'base64');
    if (data.length > MAX_UPLOAD_BYTES) fail('Photo is larger than 3 MB');
    const asset = await this.assets.create({
      contentType: match[1],
      data,
      size: data.length,
      name: str(body.name, 120),
    });
    await this.log(req, 'asset.upload', 'asset', idOf(asset), { size: data.length });
    return { id: idOf(asset), url: `/v1/assets/${idOf(asset)}` };
  }
}
