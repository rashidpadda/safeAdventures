/** B39a: a package or extra that is off sale cannot be seen, quoted or booked. */
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { Addon, Inventory, Product, Variant } from '../schemas';
import { Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

const SLUG = 'classic-evening-safari';

interface Detail {
  id: string;
  variants: { id: string; slots: string[] }[];
  addons: { id: string }[];
}

let t: TestApp;
let day = 2;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));
const detail = async () =>
  (await new Client(t.base).get(`/catalog/products/${SLUG}`)).body as Detail;

beforeAll(async () => {
  t = await startApp();
});

afterAll(async () => {
  await t?.close();
});

afterEach(async () => {
  await model<Variant>(Variant.name).collection.updateMany({}, { $unset: { isActive: 1 } });
  await model<Addon>(Addon.name).collection.updateMany({}, { $unset: { isActive: 1 } });
});

const switchOff = async (name: string, id: string) => {
  const rows = model(name);
  const _id = new rows.base.Types.ObjectId(id);
  await rows.collection.updateOne({ _id }, { $set: { isActive: false } });
};

async function selection(withAddon = false) {
  const tour = await detail();
  const variant = tour.variants[0]!;
  day += 1;
  return {
    productId: tour.id,
    variantId: variant.id,
    date: nextWeekday(day),
    slot: variant.slots[0]!,
    pax: { adult: 2, child: 0, infant: 0 },
    addons: withAddon ? [{ id: tour.addons[0]!.id, qty: 1 }] : [],
  };
}

describe('off sale', () => {
  it('hides a package from the tour page and its departures, and will not quote it', async () => {
    const wanted = await selection();
    expect((await new Client(t.base).post('/pricing/quote', wanted)).body.quote.ok).toBe(true);

    await switchOff(Variant.name, wanted.variantId);

    const tour = await detail();
    expect(tour.variants.map((variant) => variant.id)).not.toContain(wanted.variantId);
    const open = await new Client(t.base).get(`/catalog/products/${tour.id}/availability`);
    expect(JSON.stringify(open.body)).not.toContain(wanted.variantId);
    const quote = await new Client(t.base).post('/pricing/quote', wanted);
    expect(quote.body.quote.ok).toBe(false);
    expect((await new Client(t.base).post('/cart/items', wanted)).status).toBeGreaterThanOrEqual(
      400,
    );
  });

  it('refuses to check out a package switched off after it went into the cart', async () => {
    const wanted = await selection();
    const guest = new Client(t.base);
    expect((await guest.post('/cart/items', wanted)).status).toBe(201);

    await switchOff(Variant.name, wanted.variantId);

    const started = await guest.post('/checkout/start', contact('offsale@example.test'));
    expect(started.status).toBeGreaterThanOrEqual(400);
  });

  it('hides an extra and will not sell it', async () => {
    const wanted = await selection(true);
    const addonId = wanted.addons[0]!.id;

    await switchOff(Addon.name, addonId);

    expect((await detail()).addons.map((addon) => addon.id)).not.toContain(addonId);
    expect((await new Client(t.base).post('/pricing/quote', wanted)).body.quote.ok).toBe(false);
    expect((await new Client(t.base).post('/cart/items', wanted)).status).toBeGreaterThanOrEqual(
      400,
    );
  });
});

/** The horizon fill may write a departure just after its time, or its tour, was removed. */
describe('a departure left behind by a fill', () => {
  const availability = async (productId: string) =>
    JSON.stringify(
      (await new Client(t.base).get(`/catalog/products/${productId}/availability`)).body,
    );

  it('is neither listed nor bookable once its time is gone from the package', async () => {
    const wanted = await selection();
    const stray = { variantId: wanted.variantId, date: wanted.date, slot: '23:45' };
    await model<Inventory>(Inventory.name).create({ ...stray, capacity: 10, cutoffMinutes: 0 });

    expect(await availability(wanted.productId)).not.toContain('23:45');
    const quote = await new Client(t.base).post('/pricing/quote', { ...wanted, slot: '23:45' });
    expect(quote.body.availability.bookable).toBe(false);
  });

  it('is neither listed nor bookable once its tour is deleted', async () => {
    const wanted = await selection();
    const tours = model<Product>(Product.name);
    await tours.updateOne({ _id: wanted.productId }, { deletedAt: new Date(), status: 'archived' });

    const listed = await new Client(t.base).get(
      `/catalog/products/${wanted.productId}/availability`,
    );
    const quote = await new Client(t.base).post('/pricing/quote', wanted);
    await tours.updateOne({ _id: wanted.productId }, { deletedAt: null, status: 'published' });

    expect(listed.status).toBe(404);
    expect(quote.body.availability.bookable).toBe(false);
  });
});
