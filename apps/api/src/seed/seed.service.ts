import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import {
  productFromPrice,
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
  User,
  Variant,
} from '../schemas';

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

    if ((await this.products.countDocuments()) === 0) {
      const cityIds = new Map<string, string>();
      for (const city of seedCities) {
        const doc = await this.cities.create(city);
        cityIds.set(city.slug, String(doc._id));
      }
      const categoryIds = new Map<string, string>();
      for (const category of seedCategories) {
        const doc = await this.categories.create(category);
        categoryIds.set(category.slug, String(doc._id));
      }
      for (const product of seedProducts) {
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
          const doc = await this.variants.create({ ...variant, productId: String(created._id) });
          const today = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString().slice(0, 10);
          const slots = [];
          for (let day = 0; day < 40; day += 1) {
            for (const slot of variant.slots) {
              slots.push({
                variantId: String(doc._id),
                date: addDays(today, day),
                slot,
                capacity: variant.capacity,
                booked: 0,
                held: 0,
                cutoffMinutes: variant.cutoffMinutes,
                blocked: false,
              });
            }
          }
          await this.inventory.insertMany(slots);
        }
        if (product.addons.length) {
          await this.addons.insertMany(
            product.addons.map((addon) => ({ ...addon, productId: String(created._id) })),
          );
        }
      }
      await this.posts.insertMany(seedPosts);
      await this.promos.insertMany(
        seedPromos.map((promo) => ({
          ...promo,
          code: promo.code.toUpperCase(),
          validFrom: '2026-01-01',
          validTo: '2027-12-31',
        })),
      );
      this.logger.log(`Seeded ${seedProducts.length} products`);
    }
  }
}
