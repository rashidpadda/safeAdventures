import { gulfDate } from '@safeadventures/shared';
import { Logger } from '@nestjs/common';
import mongoose, { Connection, Model, Types } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../database/memory-mongo';
import {
  Inventory,
  InventorySchema,
  Product,
  ProductSchema,
  SiteSetting,
  SiteSettingSchema,
  Variant,
  VariantSchema,
} from '../schemas';
import { InventoryHorizonRepository, type NewSlot } from './inventory-horizon.repository';
import { InventoryHorizonService } from './inventory-horizon.service';

/** 22:00 UTC is already the next day in the Gulf. */
const NOW = new Date('2027-03-01T22:00:00Z');
const DAYS = ['2027-03-02', '2027-03-03', '2027-03-04'];
const SLOTS = ['08:00', '15:00'];

let connection: Connection;
let products: Model<Product>;
let variants: Model<Variant>;
let inventory: Model<Inventory>;
let settings: Model<SiteSetting>;
let repository: InventoryHorizonRepository;
let service: InventoryHorizonService;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  products = connection.model<Product>(Product.name, ProductSchema);
  variants = connection.model<Variant>(Variant.name, VariantSchema);
  inventory = connection.model<Inventory>(Inventory.name, InventorySchema);
  await inventory.init(); // the unique index is what makes parallel runs safe
  settings = connection.model<SiteSetting>(SiteSetting.name, SiteSettingSchema);
  await settings.init();
  repository = new InventoryHorizonRepository(products, variants, inventory, settings);
}, 120_000);

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  jest.restoreAllMocks();
  await Promise.all([
    products.deleteMany(),
    variants.deleteMany(),
    inventory.deleteMany(),
    settings.deleteMany(),
  ]);
  service = new InventoryHorizonService(repository);
});

/** Inserted past validation: the fill reads only these fields. */
async function addTour(
  options: { status?: string; deletedAt?: Date | null; slots?: string[] } = {},
) {
  const productId = new Types.ObjectId();
  const variantId = new Types.ObjectId();
  await products.collection.insertOne({
    _id: productId,
    slug: `tour-${productId}`,
    status: options.status ?? 'published',
    deletedAt: options.deletedAt ?? null,
  });
  await variants.collection.insertOne({
    _id: variantId,
    productId: String(productId),
    slug: 'standard',
    slots: options.slots ?? SLOTS,
    capacity: 12,
    cutoffMinutes: 90,
  });
  return String(variantId);
}

const rowsOf = (variantId: string) =>
  inventory.find({ variantId }).sort({ date: 1, slot: 1 }).lean();

describe('inventory horizon fill', () => {
  it('adds every slot of every day, starting at the Gulf date', async () => {
    const variantId = await addTour();

    const added = await service.fill(NOW, 3);

    expect(gulfDate(NOW)).toBe(DAYS[0]);
    expect(added).toBe(6);
    const rows = await rowsOf(variantId);
    expect(rows.map((row) => `${row.date} ${row.slot}`)).toEqual(
      DAYS.flatMap((date) => SLOTS.map((slot) => `${date} ${slot}`)),
    );
    expect(rows[0]).toMatchObject({
      capacity: 12,
      cutoffMinutes: 90,
      booked: 0,
      held: 0,
      blocked: false,
      createdAt: expect.any(Date),
      updatedAt: expect.any(Date),
    });
  });

  it('leaves an existing row exactly as it was', async () => {
    const variantId = await addTour();
    await inventory.create({
      variantId,
      date: DAYS[0],
      slot: SLOTS[0],
      capacity: 4,
      cutoffMinutes: 15,
      booked: 3,
      held: 1,
      blocked: true,
    });
    const before = await inventory.findOne({ variantId }).lean();

    expect(await service.fill(NOW, 3)).toBe(5);

    const after = await inventory.findOne({ variantId, date: DAYS[0], slot: SLOTS[0] }).lean();
    expect(after).toEqual(before);
  });

  it('adds nothing on a second run', async () => {
    const variantId = await addTour();
    await service.fill(NOW, 3);
    const before = await rowsOf(variantId);

    expect(await service.fill(NOW, 3)).toBe(0);

    expect(await rowsOf(variantId)).toEqual(before);
  });

  it('adds only the new days when the horizon moves on', async () => {
    await addTour();
    await service.fill(NOW, 3);

    const tomorrow = new Date(NOW.getTime() + 24 * 60 * 60 * 1000);

    expect(await service.fill(tomorrow, 3)).toBe(2);
  });

  it('inserts each row once when two runs overlap', async () => {
    await addTour();

    const [first, second] = await Promise.all([service.fill(NOW, 30), service.fill(NOW, 30)]);

    expect(first + second).toBe(60);
    expect(await inventory.countDocuments()).toBe(60);
  });

  it('fills hidden tours and skips deleted ones', async () => {
    const hidden = await addTour({ status: 'hidden' });
    const deleted = await addTour({ deletedAt: new Date() });

    await service.fill(NOW, 3);

    expect(await rowsOf(hidden)).toHaveLength(6);
    expect(await rowsOf(deleted)).toHaveLength(0);
  });

  it.each([
    ['no slots', { slots: undefined }],
    ['a slot that is not a time', { slots: ['08:00', 'noon'] }],
    ['no capacity', { capacity: undefined }],
    ['a negative capacity', { capacity: -1 }],
    ['a capacity stored as text', { capacity: '12' }],
    ['a fractional cutoff', { cutoffMinutes: 1.5 }],
  ])('skips and logs a package with %s, and fills the others', async (_case, fault) => {
    const logged = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const bad = await addTour();
    const good = await addTour();
    await variants.collection.updateOne({ _id: new Types.ObjectId(bad) }, [
      { $set: Object.fromEntries(Object.entries(fault).map(([k, v]) => [k, v ?? '$$REMOVE'])) },
    ]);

    expect(await service.fill(NOW, 3)).toBe(6);

    expect(await rowsOf(good)).toHaveLength(6);
    expect(await rowsOf(bad)).toHaveLength(0);
    expect(logged).toHaveBeenCalledWith(expect.stringContaining(bad));
  });

  it('keeps inserting the rows after one the database refuses', async () => {
    const collection = inventory.collection.collectionName;
    await connection.db!.command({ collMod: collection, validator: { capacity: { $lt: 100 } } });
    const row = { variantId: 'v', date: DAYS[0], cutoffMinutes: 0 };

    await expect(
      repository.insertMissing([
        { ...row, slot: '08:00', capacity: 100 },
        { ...row, slot: '15:00', capacity: 1 },
      ]),
    ).rejects.toThrow('Document failed validation');

    await connection.db!.command({ collMod: collection, validator: {} });
    expect((await rowsOf('v')).map((stored) => stored.slot)).toEqual(['15:00']);
  });

  it('throws when the database cannot satisfy the write concern', async () => {
    // No automatic index build: it would wait on the same impossible concern.
    const strict = await mongoose
      .createConnection(await startMemoryMongo(), {
        writeConcern: { w: 3, wtimeoutMS: 500 },
        autoIndex: false,
        autoCreate: false,
      })
      .asPromise();
    try {
      const unsafe = new InventoryHorizonRepository(
        products,
        variants,
        strict.model<Inventory>(Inventory.name, InventorySchema),
        settings,
      );
      const row = { variantId: 'w', date: DAYS[0], slot: '08:00', capacity: 1, cutoffMinutes: 0 };

      await expect(unsafe.insertMissing([row])).rejects.toBeInstanceOf(
        mongoose.mongo.MongoServerError,
      );
    } finally {
      await strict.close();
    }
  });

  it('fills more tours and rows than one batch holds', async () => {
    for (let tour = 0; tour < 120; tour += 1) await addTour();

    expect(await service.fill(NOW, 10)).toBe(120 * 2 * 10);
  });
});

describe('filling packages made during the day', () => {
  it('adds their departures at once, though the day is already filled, and nobody else’s', async () => {
    await service.ensureCurrent(NOW, DAYS.length);
    const made = await addTour();
    const other = await addTour();
    const stored = await variants.findById(made).lean();

    const added = await service.fillPackages([stored!], NOW, DAYS.length);

    expect(added).toBe(DAYS.length * SLOTS.length);
    expect(await inventory.countDocuments({ variantId: String(other) })).toBe(0);
    expect(await service.fillPackages([stored!], NOW, DAYS.length)).toBe(0);
  });
});

describe('inventory horizon, once per Gulf day', () => {
  const tomorrow = new Date(NOW.getTime() + 24 * 60 * 60 * 1000);
  /** Another instance of the API: same database, no memory of earlier calls. */
  const coldInstance = () => new InventoryHorizonService(repository);

  it('fills and records the day and horizon', async () => {
    await addTour();

    await service.ensureCurrent(NOW, 3);

    expect(await inventory.countDocuments()).toBe(6);
    const mark = await settings.findOne({ key: 'inventoryHorizon' }).lean();
    expect(mark?.data).toEqual({ day: DAYS[0], horizonDays: 3 });
  });

  it('costs a cold instance one read on a day already filled', async () => {
    await addTour();
    await service.ensureCurrent(NOW, 3);
    const read = jest.spyOn(repository, 'lastFill');
    const fill = jest.spyOn(repository, 'variantBatches');

    await coldInstance().ensureCurrent(NOW, 3);

    expect(read).toHaveBeenCalledTimes(1);
    expect(fill).not.toHaveBeenCalled();
  });

  it('costs a warm instance nothing on a day already filled', async () => {
    await service.ensureCurrent(NOW, 3);
    const read = jest.spyOn(repository, 'lastFill');

    await service.ensureCurrent(NOW, 3);

    expect(read).not.toHaveBeenCalled();
  });

  it('fills again on the next Gulf day', async () => {
    await addTour();
    await service.ensureCurrent(NOW, 3);

    await service.ensureCurrent(tomorrow, 3);

    expect(await inventory.countDocuments()).toBe(8);
  });

  it('fills again the same day only when the horizon is raised', async () => {
    await addTour();
    await service.ensureCurrent(NOW, 3);
    const fill = jest.spyOn(repository, 'variantBatches');

    await coldInstance().ensureCurrent(NOW, 2);
    expect(fill).not.toHaveBeenCalled();
    await service.ensureCurrent(NOW, 5);

    expect(await inventory.countDocuments()).toBe(10);
  });

  it('shares one run between concurrent callers', async () => {
    await addTour();
    const fill = jest.spyOn(repository, 'variantBatches');

    await Promise.all([1, 2, 3].map(() => service.ensureCurrent(NOW, 3)));

    expect(fill).toHaveBeenCalledTimes(1);
  });

  it('logs a failed fill for a caller that must carry on', async () => {
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(repository, 'lastFill').mockRejectedValueOnce(new Error('database away'));

    await expect(service.ensureCurrentOrLog(NOW, 3)).resolves.toBeUndefined();

    expect(logged).toHaveBeenCalledWith(expect.stringContaining('database away'));
  });

  it('finishes the other batches when one fails, and records nothing', async () => {
    for (let tour = 0; tour < 120; tour += 1) await addTour();
    const failure = new Error('write failed');
    jest.spyOn(repository, 'insertMissing').mockRejectedValueOnce(failure);

    // 2400 rows in three writes of at most 1000: only the first is lost.
    await expect(service.ensureCurrent(NOW, 10)).rejects.toBe(failure);

    expect(await inventory.countDocuments()).toBe(2400 - 1000);
    expect(await settings.countDocuments()).toBe(0);
  });

  it('records nothing when the fill fails, so the next call tries again', async () => {
    await addTour();
    const failure = new Error('write failed');
    jest.spyOn(repository, 'insertMissing').mockRejectedValueOnce(failure);

    await expect(service.ensureCurrent(NOW, 3)).rejects.toBe(failure);
    expect(await settings.countDocuments()).toBe(0);
    await service.ensureCurrent(NOW, 3);

    expect(await inventory.countDocuments()).toBe(6);
  });
});

describe('inventory horizon insert errors', () => {
  const slot: NewSlot = {
    variantId: 'v',
    date: DAYS[0],
    slot: SLOTS[0],
    capacity: 1,
    cutoffMinutes: 0,
  };
  const repositoryFailingWith = (error: unknown) => {
    const failing = { bulkWrite: () => Promise.reject(error) } as unknown as Model<Inventory>;
    return new InventoryHorizonRepository(products, variants, failing, settings);
  };

  const bulkError = (codes: number[], upsertedCount: number, concern?: object) =>
    Object.assign(
      new mongoose.mongo.MongoBulkWriteError({ message: 'bulk', code: 1 }, {} as never),
      {
        writeErrors: codes.map((code) => ({ code })),
        result: { upsertedCount, getWriteConcernError: () => concern },
      },
    );

  it('counts what it added when another run inserted the same rows first', async () => {
    const repository = repositoryFailingWith(bulkError([11000], 2));

    await expect(repository.insertMissing([slot])).resolves.toBe(2);
  });

  it('throws any other write error', async () => {
    const error = bulkError([11000, 121], 0);

    await expect(repositoryFailingWith(error).insertMissing([slot])).rejects.toBe(error);
  });

  it.each([
    ['no write errors at all', bulkError([], 1, { code: 64 })],
    ['duplicates and a write concern error', bulkError([11000], 1, { code: 64 })],
  ])('throws for %s', async (_case, error) => {
    await expect(repositoryFailingWith(error).insertMissing([slot])).rejects.toBe(error);
  });
});
