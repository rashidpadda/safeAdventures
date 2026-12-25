import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import {
  productFromPrice,
  RETIRED_CATEGORY_SLUGS,
  seedCategories,
  seedCities,
  seedPosts,
  seedProducts,
  seedPromos,
} from '@safeadventures/shared';
import { Model } from 'mongoose';
import {
  Addon,
  BlogPost,
  Category,
  City,
  Inventory,
  Product,
  Promo,
  SiteSetting,
  User,
  Variant,
} from '../schemas';
import { identifiedRules } from '../catalog/price-rule-identity';

function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map((part) => Number(part));
  return new Date(Date.UTC(year, (month ?? 1) - 1, (day ?? 1) + days)).toISOString().slice(0, 10);
}

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly config: ConfigService,
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(Category.name) private readonly categories: Model<Category>,
    @InjectModel(City.name) private readonly cities: Model<City>,
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(Variant.name) private readonly variants: Model<Variant>,
    @InjectModel(Addon.name) private readonly addons: Model<Addon>,
    @InjectModel(Inventory.name) private readonly inventory: Model<Inventory>,
    @InjectModel(BlogPost.name) private readonly posts: Model<BlogPost>,
    @InjectModel(Promo.name) private readonly promos: Model<Promo>,
    @InjectModel(SiteSetting.name) private readonly settings: Model<SiteSetting>,
  ) {}

  async onApplicationBootstrap() {
    if (this.config.get<string>('SEED_ON_BOOT') !== 'true') return;
    await this.seed();
  }

  async seed() {
    const adminEmail = (
      this.config.get<string>('ADMIN_EMAIL') ?? 'admin@safeadventures.test'
    ).toLowerCase();
    if (!(await this.users.exists({ email: adminEmail }))) {
      await this.users.create({
        email: adminEmail,
        name: 'safeAdventures admin',
        passwordHash: await bcrypt.hash(
          this.config.get<string>('ADMIN_PASSWORD') ?? 'SafeAdmin!2026',
          10,
        ),
        role: 'admin',
        emailVerifiedAt: new Date(),
      });
      this.logger.log(`Seeded admin ${adminEmail}`);
    }

    const firstRun = (await this.products.countDocuments()) === 0;
    const cityIds = new Map<string, string>();
    for (const city of seedCities) {
      const doc =
        (await this.cities.findOne({ slug: city.slug })) ?? (await this.cities.create(city));
      cityIds.set(city.slug, String(doc._id));
    }
    const categoryIds = new Map<string, string>();
    for (const category of seedCategories) {
      const doc =
        (await this.categories.findOne({ slug: category.slug })) ??
        (await this.categories.create(category));
      categoryIds.set(category.slug, String(doc._id));
    }
    await this.moveToAllEmirates(cityIds);
    await this.addSafariCards();
    await this.retireCarServices();
    // Add catalog items that are new in code. Existing ones, and ones an admin deleted, are left alone.
    let added = 0;
    for (const product of seedProducts) {
      if (await this.products.exists({ slug: product.slug })) continue;
      const created = await this.products.create({
        ...product,
        categoryId: categoryIds.get(product.categorySlug),
        cityId: cityIds.get(product.citySlug),
        fromPriceMinor: productFromPrice(product),
        freeCancellation: product.cancellation.kind === 'free_until_hours',
        currencyBase: 'AED',
        status: 'published',
        deletedAt: null,
        variants: undefined,
        addons: undefined,
      });
      for (const variant of product.variants) {
        const priceRules = identifiedRules(variant.priceRules, new Date());
        const fields = { ...variant, priceRules, productId: String(created._id) };
        const doc = await this.variants.create(fields);
        await this.ensureInventory(doc);
      }
      if (product.addons.length) {
        await this.addons.insertMany(
          product.addons.map((addon) => ({ ...addon, productId: String(created._id) })),
        );
      }
      added += 1;
    }
    if (added) this.logger.log(`Seeded ${added} products`);
    if (firstRun) {
      await this.posts.insertMany(seedPosts);
      await this.promos.insertMany(
        seedPromos.map((promo) => ({
          ...promo,
          code: promo.code.toUpperCase(),
          validFrom: '2026-01-01',
          validTo: '2027-12-31',
        })),
      );
    }
  }

  /**
   * Chauffeur and airport services first launched as Dubai-only. They now cover every emirate:
   * move them to the "All emirates" city and rename the old outside-Dubai option. Only rows still
   * holding the original values are touched, so admin edits stay as they are.
   */
  private async moveToAllEmirates(cityIds: Map<string, string>) {
    const dubai = cityIds.get('dubai');
    const uae = cityIds.get('uae');
    if (!dubai || !uae) return;
    const slugs = seedProducts.filter((item) => item.citySlug === 'uae').map((item) => item.slug);
    const moved = await this.products.updateMany(
      { slug: { $in: slugs }, cityId: dubai },
      { $set: { cityId: uae } },
    );
    await this.addons.updateMany(
      { slug: 'outside-dubai', 'name.en': 'Trips outside Dubai (Abu Dhabi, Sharjah, Al Ain)' },
      {
        $set: {
          name: { en: 'Intercity trip to another emirate', ar: 'رحلة بين المدن إلى إمارة أخرى' },
        },
      },
    );
    for (const category of seedCategories) {
      await this.categories.updateOne(
        {
          slug: category.slug,
          'description.en': {
            $regex: /Dubai desert|at DXB and DWC\.|minibuses in 5 or 10 hour packages/,
          },
        },
        { $set: { description: category.description } },
      );
    }
    if (moved.modifiedCount)
      this.logger.log(`Moved ${moved.modifiedCount} services to all emirates`);
  }

  /**
   * The site now sells desert adventures only. Switch the car-with-driver and airport services off
   * once, so an admin who switches one back on later keeps that choice. Nothing is deleted except
   * the seeded blog post about chauffeur packages, and only if no one has edited its title.
   */
  private async retireCarServices() {
    const marker = 'migration:retire-car-services';
    if (await this.settings.exists({ key: marker })) return;
    const off = await this.categories.updateMany(
      { slug: { $in: RETIRED_CATEGORY_SLUGS } },
      { $set: { enabled: false } },
    );
    await this.posts.deleteOne({
      slug: 'five-or-ten-hours-with-a-driver',
      'title.en': 'Five or ten hours with a driver?',
    });
    await this.settings.create({ key: marker, data: { at: new Date().toISOString() } });
    if (off.modifiedCount) this.logger.log(`Switched off ${off.modifiedCount} car services`);
  }

  /** Desert products seeded before cards had sections and chips get them from code. Admin edits stay. */
  private async addSafariCards() {
    let updated = 0;
    for (const product of seedProducts) {
      if (!product.safari) continue;
      const result = await this.products.updateOne(
        { slug: product.slug, $or: [{ safari: null }, { safari: { $exists: false } }] },
        { $set: { safari: product.safari } },
      );
      updated += result.modifiedCount;
    }
    if (updated) this.logger.log(`Added desert card details to ${updated} products`);
  }

  /** Make sure a variant has bookable slots for the coming days. Existing rows keep their bookings. */
  async ensureInventory(
    variant: { _id: unknown; slots: string[]; capacity: number; cutoffMinutes: number },
    days = 60,
  ) {
    const today = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const variantId = String(variant._id);
    const ops = [];
    for (let day = 0; day < days; day += 1) {
      const date = addDays(today, day);
      for (const slot of variant.slots) {
        ops.push({
          updateOne: {
            filter: { variantId, date, slot },
            update: {
              $setOnInsert: { booked: 0, held: 0, blocked: false },
              $set: { capacity: variant.capacity, cutoffMinutes: variant.cutoffMinutes },
            },
            upsert: true,
          },
        });
      }
    }
    if (ops.length) await this.inventory.bulkWrite(ops);
  }
}
