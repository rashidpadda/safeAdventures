/**
 * Live site without card payments: "reserve now, pay on the day". Covers TC-39.
 * Also TC-40: the site sells desert adventures only.
 */
import { Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
const client = () => new Client(t.base);

beforeAll(async () => {
  t = await startApp({ PAYMENT_PROVIDER: 'pay_on_arrival' });
});

afterAll(async () => {
  await t?.close();
});

describe('Pay on the day', () => {
  it('TC-39 checkout confirms at once, marks payment due, and cancelling refunds nothing', async () => {
    expect((await client().get('/checkout/options')).body).toEqual({ provider: 'pay_on_arrival' });

    const product = (await client().get('/catalog/products/buggy-1000cc-two-seat')).body;
    const browser = client();
    const item = {
      productId: product.id,
      variantId: product.variants[0].id,
      date: nextWeekday(4),
      slot: '08:00',
      pax: { adult: 2, child: 0, infant: 0 },
      addons: [],
    };
    expect((await browser.post('/cart/items', item)).status).toBe(201);
    const email = 'arrival@example.com';
    const start = await browser.post('/checkout/start', { ...contact(email), locale: 'en' });
    expect(start.status).toBe(201);
    expect(start.body.payment.provider).toBe('pay_on_arrival');
    expect(start.body.status).toBe('confirmed');

    // The test adapter is not offered when paying on the day.
    expect(
      (await browser.post('/payments/dev/confirm', { paymentId: start.body.payment.id })).status,
    ).toBe(404);

    const order = await client().get(
      `/orders/lookup?email=${email}&reference=${start.body.reference}`,
    );
    expect(order.body).toMatchObject({ status: 'confirmed', paymentMode: 'pay_on_arrival' });
    expect(order.body.vouchers).toHaveLength(1);
    expect((await browser.get('/cart')).body.items).toHaveLength(0);

    const seats = await client().get(
      `/catalog/products/${product.id}/availability?from=${item.date}&to=${item.date}`,
    );
    expect(JSON.stringify(seats.body)).toContain(item.date);

    const cancelled = await client().post(`/orders/${order.body.id}/cancel`, { email });
    expect(cancelled.body).toEqual({ status: 'cancelled', refundMinor: 0 });
  });

  it('TC-40 the site sells desert adventures only', async () => {
    const categories = (await client().get('/catalog/categories')).body as { slug: string }[];
    expect(categories.map((row) => row.slug)).toEqual(['desert-safaris']);
    const all = (await client().get('/catalog/products?pageSize=60')).body.items as {
      categorySlug: string;
    }[];
    expect(all.length).toBeGreaterThanOrEqual(30);
    expect(new Set(all.map((row) => row.categorySlug))).toEqual(new Set(['desert-safaris']));
    expect((await client().get('/catalog/products/executive-sedan-with-driver')).status).toBe(404);
    expect((await client().get('/catalog/products?featured=chauffeur')).status).toBe(400);
  });
});
