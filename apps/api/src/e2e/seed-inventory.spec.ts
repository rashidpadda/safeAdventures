/** B46: seeding fills departures through the horizon fill: the configured days, and insert only. */
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { Inventory, Variant } from '../schemas';
import { TestApp, startApp } from './harness';

jest.setTimeout(120_000);

const HORIZON_DAYS = 10;

let t: TestApp;

beforeAll(async () => {
  t = await startApp({ BOOKING_HORIZON_DAYS: String(HORIZON_DAYS) });
});

afterAll(async () => {
  await t?.close();
});

it('gives each seeded departure exactly the configured days', async () => {
  const variants = await t.app.get<Model<Variant>>(getModelToken(Variant.name)).find().lean();
  const departures = variants.reduce((sum, variant) => sum + variant.slots.length, 0);

  const rows = await t.app.get<Model<Inventory>>(getModelToken(Inventory.name)).countDocuments();

  expect(rows).toBe(departures * HORIZON_DAYS);
});
