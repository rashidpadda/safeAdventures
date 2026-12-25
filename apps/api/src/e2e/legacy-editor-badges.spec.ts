/** B38e: saving in the earlier product editor keeps every badge the contract allows. */
import { PRODUCT_BADGES } from '@safeadventures/shared';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;

beforeAll(async () => {
  t = await startApp();
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
});

afterAll(async () => {
  await t?.close();
});

it('keeps the instant badge, with every other one', async () => {
  const list = await admin.get('/admin/catalog/products');
  const [tour] = list.body;

  const saved = await admin.patch(`/admin/catalog/products/${tour.id}`, {
    badges: [...PRODUCT_BADGES],
  });

  expect(saved.status).toBe(200);
  expect(saved.body.badges).toEqual([...PRODUCT_BADGES]);
});
