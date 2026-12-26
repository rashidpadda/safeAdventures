import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { cardVehicle, hasHotelPickup, remainingSeats, slotStart } from '@safeadventures/shared';
import { isValidObjectId, Model } from 'mongoose';
import { catalogFilter } from './catalog.filters';
import { ClosureRepository } from '../commerce/closures/closure.repository';
import { InventoryHorizonService } from '../commerce/inventory-horizon.service';
import { AvailabilityQuery, ListProductsQuery } from './dto';
import { Addon, Category, City, Hold, Inventory, Product, Variant } from '../schemas';
import { ON_SALE } from './on-sale';

function idOf(doc: { _id: unknown }): string {
  return String(doc._id);
}

function dubaiToday(): string {
  return new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map((part) => Number(part));
  return new Date(Date.UTC(year, (month ?? 1) - 1, (day ?? 1) + days)).toISOString().slice(0, 10);
}

@Injectable()
export class CatalogService {
  constructor(
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(Variant.name) private readonly variants: Model<Variant>,
    @InjectModel(Addon.name) private readonly addons: Model<Addon>,
    @InjectModel(Category.name) private readonly categories: Model<Category>,
    @InjectModel(City.name) private readonly cities: Model<City>,
    @InjectModel(Inventory.name) private readonly inventory: Model<Inventory>,
    @InjectModel(Hold.name) private readonly holds: Model<Hold>,
    private readonly horizon: InventoryHorizonService,
    private readonly config: ConfigService,
    private readonly closures: ClosureRepository,
  ) {}

  listCategories() {
    return this.categories.find().sort({ order: 1 }).lean();
  }

  /** Categories shown on the site: the admin can switch a service off. */
  listEnabledCategories() {
    return this.categories
      .find({ enabled: { $ne: false } })
      .sort({ order: 1 })
      .lean();
  }

  listCities() {
    return this.cities.find().sort({ slug: 1 }).lean();
  }

  async listProducts(query: ListProductsQuery) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;
    const [categories, cities] = await Promise.all([this.listCategories(), this.listCities()]);
    const category = query.category
      ? categories.find((item) => item.slug === query.category)
      : undefined;
    const city = query.city ? cities.find((item) => item.slug === query.city) : undefined;
    const filter = catalogFilter({
      categoryId: category ? idOf(category) : undefined,
      cityId: city ? idOf(city) : undefined,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      q: query.q,
      instant: query.instant,
      freeCancellation: query.freeCancellation,
      featuredGroup: query.featured,
    });
    const disabled = categories.filter((item) => item.enabled === false).map((item) => idOf(item));
    if (category && category.enabled === false) filter.categoryId = { $in: [] };
    else if (!category && disabled.length) filter.categoryId = { $nin: disabled };
    if (query.duration === 'short') filter.durationMinutes = { $lte: 120 };
    if (query.duration === 'half') filter.durationMinutes = { $gt: 120, $lte: 300 };
    if (query.duration === 'full') filter.durationMinutes = { $gt: 300 };
    if (query.rating) filter.ratingAvg = { $gte: query.rating };
    if (query.kind) {
      const matched = await this.variants
        .find({ kind: query.kind, ...ON_SALE })
        .select('productId')
        .lean();
      filter._id = { $in: matched.map((item) => item.productId) };
    }
    const sort: Record<string, 1 | -1> =
      query.sort === 'price_asc'
        ? { fromPriceMinor: 1 }
        : query.sort === 'price_desc'
          ? { fromPriceMinor: -1 }
          : query.sort === 'rating'
            ? { ratingAvg: -1 }
            : query.sort === 'newest'
              ? { createdAt: -1 }
              : { order: 1 };
    const [rows, total] = await Promise.all([
      this.products
        .find(filter)
        .sort(sort)
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      this.products.countDocuments(filter),
    ]);
    const ids = rows.map((row) => idOf(row));
    const [variantRows, addonRows] = await Promise.all([
      this.variants.find({ productId: { $in: ids }, ...ON_SALE }).lean(),
      this.addons.find({ productId: { $in: ids }, ...ON_SALE }).lean(),
    ]);
    return {
      items: rows.map((row) => this.toCard(row, categories, cities, variantRows, addonRows)),
      total,
      page,
      pageSize,
    };
  }

  async getBySlug(slug: string) {
    const product = await this.products
      .findOne({ slug, status: 'published', deletedAt: null })
      .lean();
    if (!product) throw new NotFoundException('Product not found');
    if (await this.categories.exists({ _id: product.categoryId, enabled: false }))
      throw new NotFoundException('Product not found');
    const [categories, cities, variants, addons, related] = await Promise.all([
      this.listCategories(),
      this.listCities(),
      this.variants.find({ productId: idOf(product), ...ON_SALE }).lean(),
      this.addons.find({ productId: idOf(product), ...ON_SALE }).lean(),
      this.products
        .find({
          categoryId: product.categoryId,
          status: 'published',
          slug: { $ne: slug },
          deletedAt: null,
        })
        .sort({ order: 1 })
        .limit(3)
        .lean(),
    ]);
    const relatedIds = related.map((row) => idOf(row));
    const [relatedVariants, relatedAddons] = await Promise.all([
      this.variants.find({ productId: { $in: relatedIds }, ...ON_SALE }).lean(),
      this.addons.find({ productId: { $in: relatedIds }, ...ON_SALE }).lean(),
    ]);
    return {
      ...this.toDetail(product, categories, cities, variants, addons),
      related: related.map((row) =>
        this.toCard(row, categories, cities, relatedVariants, relatedAddons),
      ),
    };
  }

  async availability(productId: string, query: AvailabilityQuery) {
    const product = isValidObjectId(productId)
      ? await this.products.findOne({ _id: productId, deletedAt: null }).lean()
      : null;
    if (!product) throw new NotFoundException('Product not found');
    const horizonDays = this.config.getOrThrow<number>('BOOKING_HORIZON_DAYS');
    await this.horizon.ensureCurrentOrLog(new Date(), horizonDays);
    const from = query.from ?? dubaiToday();
    const to = query.to && query.to >= from ? query.to : addDays(from, 21);
    const cappedTo = to > addDays(from, 45) ? addDays(from, 45) : to;
    const variants = await this.variants.find({ productId, ...ON_SALE }).lean();
    const variantIds = variants.map((variant) => idOf(variant));
    const [rows, holdGroups] = await Promise.all([
      this.inventory
        .find({ variantId: { $in: variantIds }, date: { $gte: from, $lte: cappedTo } })
        .lean(),
      this.holds.aggregate<{ _id: { variantId: string; date: string; slot: string }; qty: number }>(
        [
          {
            $match: {
              variantId: { $in: variantIds },
              date: { $gte: from, $lte: cappedTo },
              expiresAt: { $gt: new Date() },
            },
          },
          {
            $group: {
              _id: { variantId: '$variantId', date: '$date', slot: '$slot' },
              qty: { $sum: '$qty' },
            },
          },
        ],
      ),
    ]);
    const held = new Map(
      holdGroups.map((group) => [
        `${group._id.variantId}|${group._id.date}|${group._id.slot}`,
        group.qty,
      ]),
    );
    const requested = query.pax ?? 1;
    const closed = await this.closures.closedDates(productId, { from, to: cappedTo });
    return {
      variants: variants.map((variant) => {
        const variantId = idOf(variant);
        // Only the package's own times: a fill may have written one that has since been removed.
        const mine = rows.filter(
          (row) => row.variantId === variantId && variant.slots.includes(row.slot),
        );
        const dates = [...new Set(mine.map((row) => row.date))].sort();
        return {
          variantId,
          days: dates.map((date) => ({
            date,
            slots: mine
              .filter((row) => row.date === date)
              .map((row) => {
                const start = slotStart(date, row.slot);
                const state = remainingSeats(
                  {
                    capacity: row.capacity,
                    booked: row.booked,
                    partnerHold: row.partnerHold,
                    activeHolds: held.get(`${variantId}|${date}|${row.slot}`) ?? 0,
                    blocked: row.blocked || closed.has(date),
                    cutoffMinutes: row.cutoffMinutes,
                    start: start ?? new Date(0),
                  },
                  new Date(),
                  requested,
                );
                return { time: row.slot, ...state };
              }),
          })),
        };
      }),
    };
  }

  private names(
    id: string,
    rows: { _id: unknown; name: { en: string; ar: string }; slug: string }[],
  ) {
    return rows.find((row) => idOf(row) === id);
  }

  private toCard(
    product: Product & { _id: unknown },
    categories: (Category & { _id: unknown })[],
    cities: (City & { _id: unknown })[],
    variants: (Variant & { _id: unknown; productId: string })[],
    addons: (Addon & { _id: unknown; productId: string })[] = [],
  ) {
    const own = variants.filter((variant) => variant.productId === idOf(product));
    const category = this.names(product.categoryId, categories);
    const city = this.names(product.cityId, cities);
    const kinds = [
      ...new Set(
        variants
          .filter((variant) => variant.productId === idOf(product))
          .map((variant) => variant.kind),
      ),
    ];
    return {
      id: idOf(product),
      slug: product.slug,
      bookable: true,
      type: product.type,
      title: product.title,
      summary: product.summary,
      categorySlug: product.categorySlug,
      categoryName: category?.name ?? { en: product.categorySlug, ar: product.categorySlug },
      citySlug: product.citySlug,
      cityName: city?.name ?? { en: product.citySlug, ar: product.citySlug },
      badges: product.badges,
      durationMinutes: product.durationMinutes,
      fromPriceMinor: product.fromPriceMinor,
      currencyBase: 'AED' as const,
      ratingAvg: product.ratingAvg,
      ratingCount: product.ratingCount,
      imageKey: product.imageKey,
      confirmationType: product.confirmationType,
      freeCancellation: product.freeCancellation,
      hotelPickup: hasHotelPickup(product.pickupZones ?? []),
      featuredGroup: product.featuredGroup,
      safari: product.safari ?? null,
      vehicle: cardVehicle(
        product.vehicle,
        own,
        addons.filter((addon) => addon.productId === idOf(product)),
      ),
      kinds,
    };
  }

  private toDetail(
    product: Product & { _id: unknown },
    categories: (Category & { _id: unknown })[],
    cities: (City & { _id: unknown })[],
    variants: (Variant & { _id: unknown })[],
    addons: (Addon & { _id: unknown })[],
  ) {
    return {
      ...this.toCard(product, categories, cities, variants, addons),
      description: product.description,
      highlights: product.highlights,
      itinerary: product.itinerary,
      inclusions: product.inclusions,
      exclusions: product.exclusions,
      whatToBring: product.whatToBring,
      importantInfo: product.importantInfo,
      safetyStandards: product.safetyStandards,
      meetingPoint: product.meetingPoint,
      pickupZones: product.pickupZones,
      languages: product.languages,
      cancellation: product.cancellation,
      faqs: product.faqs,
      seoTitle: product.seoTitle,
      seoDescription: product.seoDescription,
      variants: variants.map((variant) => ({
        id: idOf(variant),
        slug: variant.slug,
        name: variant.name,
        kind: variant.kind,
        minPax: variant.minPax,
        maxPax: variant.maxPax,
        allowChild: variant.allowChild,
        allowInfant: variant.allowInfant,
        ageRules: variant.ageRules,
        slots: variant.slots,
        fromPriceMinor:
          variant.priceRules.find(
            (rule) =>
              rule.priority === 0 && (rule.paxType === 'adult' || rule.paxType === 'vehicle'),
          )?.amountMinor ?? 0,
      })),
      addons: addons.map((addon) => ({
        id: idOf(addon),
        name: addon.name,
        priceMinor: addon.priceMinor,
        perPax: addon.perPax,
        maxQty: addon.maxQty,
      })),
    };
  }
}
