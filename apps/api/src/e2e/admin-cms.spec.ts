/**
 * Admin content management and airport transfers, end to end against an in-memory database.
 * Covers TC-33 to TC-38 in docs/TEST_CASES.md.
 */
import { ADMIN, Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
const client = () => new Client(t.base);
const DAY = nextWeekday(3);

async function login(email: string, password: string) {
  const browser = client();
  expect((await browser.post('/auth/login', { email, password })).status).toBe(201);
  return browser;
}

async function editable(slug: string) {
  const list = await admin.get('/admin/catalog/products');
  expect(list.status).toBe(200);
  return list.body.find((row: { slug: string }) => row.slug === slug);
}

beforeAll(async () => {
  t = await startApp();
  admin = await login(ADMIN.email, ADMIN.password);
});

afterAll(async () => {
  await t?.close();
});

describe('Airport transfers', () => {
  it('TC-33 airport transfers are a service with one-way and return prices on each car', async () => {
    const categories = await client().get('/catalog/categories');
    expect(categories.body.map((row: { slug: string }) => row.slug)).toContain('airport-transfers');
    const list = await client().get('/catalog/products?category=airport-transfers&pageSize=50');
    expect(list.body.total).toBe(6);
    const sedan = list.body.items.find(
      (row: { slug: string }) => row.slug === 'airport-transfer-executive-sedan',
    );
    expect(sedan.vehicle.prices.map((line: { amountMinor: number }) => line.amountMinor)).toEqual([
      15000, 28000,
    ]);
    expect(sedan.vehicle.outsideDubaiMinor).toBe(10000);

    const detail = await client().get('/catalog/products/airport-transfer-executive-sedan');
    expect(detail.body.variants.map((row: { slug: string }) => row.slug)).toEqual([
      'pick-up',
      'drop-off',
      'return',
    ]);
    const pickUp = detail.body.variants[0];
    const quote = await client().post('/pricing/quote', {
      productId: detail.body.id,
      variantId: pickUp.id,
      date: DAY,
      slot: '22:00',
      pax: { adult: 3, child: 0, infant: 0 },
      addons: [],
    });
    expect(quote.body.quote.totalMinor).toBe(15000);
  });

  it('TC-33 an airport pick-up can be booked and paid with the flight number', async () => {
    const detail = await client().get('/catalog/products/airport-transfer-economy-mpv');
    const browser = client();
    const add = await browser.post('/cart/items', {
      productId: detail.body.id,
      variantId: detail.body.variants[0].id,
      date: DAY,
      slot: '04:00',
      pax: { adult: 5, child: 0, infant: 0 },
      addons: [],
    });
    expect(add.status).toBe(201);
    const start = await browser.post('/checkout/start', {
      ...contact('airport@example.com'),
      pickup: 'EK 202, landing 04:10, to Palm Jumeirah',
    });
    expect(start.status).toBe(201);
    const paid = await browser.post('/payments/dev/confirm', { paymentId: start.body.payment.id });
    expect(paid.status).toBe(201);
  });
});

describe('Admin content management', () => {
  it('TC-34 only an admin can use the editing routes', async () => {
    expect((await client().get('/admin/catalog/products')).status).toBe(401);
    expect((await client().send('PUT', '/admin/site', {})).status).toBe(401);
    const customer = client();
    await customer.post('/auth/register', {
      name: 'Shopper',
      email: 'shopper@example.com',
      password: 'Shopper!2026',
    });
    expect((await customer.get('/admin/catalog/products')).status).toBe(403);
    expect((await customer.post('/admin/assets', { dataUrl: 'x' })).status).toBe(403);
  });

  it('TC-35 a price change in admin shows on the car card, the quote and the from price', async () => {
    const sedan = await editable('executive-sedan-with-driver');
    const tenHours = sedan.variants.find((row: { slug: string }) => row.slug === '10h');
    const outside = sedan.addons.find((row: { slug: string }) => row.slug === 'outside-dubai');
    const res = await admin.patch(`/admin/catalog/products/${sedan.id}`, {
      title: { en: 'Lexus ES 300h with chauffeur', ar: 'لكزس ES 300h مع سائق' },
      vehicle: {
        model: { en: 'Lexus ES 300h', ar: 'لكزس ES 300h' },
        className: { en: 'Executive sedan', ar: 'سيدان تنفيذية' },
        seats: 4,
        luggage: 2,
      },
      variants: [{ id: tenHours.id, prices: { vehicle: 55000 } }],
      addons: [{ id: outside.id, name: outside.name, priceMinor: 12000 }],
    });
    expect(res.status).toBe(200);

    const list = await client().get('/catalog/products?category=car-with-driver&pageSize=50');
    const card = list.body.items.find(
      (row: { slug: string }) => row.slug === 'executive-sedan-with-driver',
    );
    expect(card.title.en).toBe('Lexus ES 300h with chauffeur');
    expect(card.vehicle.luggage).toBe(2);
    expect(card.vehicle.prices[0].amountMinor).toBe(55000);
    expect(card.vehicle.outsideDubaiMinor).toBe(12000);

    const quote = await client().post('/pricing/quote', {
      productId: sedan.id,
      variantId: tenHours.id,
      date: DAY,
      slot: '10:00',
      pax: { adult: 2, child: 0, infant: 0 },
      addons: [],
    });
    expect(quote.body.quote.totalMinor).toBe(55000);
  });

  it('TC-35 bad input is refused with a clear message', async () => {
    const sedan = await editable('executive-sedan-with-driver');
    const patch = (body: unknown) => admin.patch(`/admin/catalog/products/${sedan.id}`, body);
    expect((await patch({ title: { en: '', ar: 'x' } })).status).toBe(400);
    expect((await patch({ status: 'live' })).status).toBe(400);
    expect((await patch({ slug: 'Has Spaces' })).status).toBe(400);
    expect((await patch({ slug: 'golden-hour-dune-safari' })).status).toBe(400);
    expect(
      (await patch({ variants: [{ id: sedan.variants[0].id, prices: { vehicle: -5 } }] })).status,
    ).toBe(400);
    expect((await patch({ variants: [{ id: sedan.variants[0].id, slots: ['8am'] }] })).status).toBe(
      400,
    );
  });

  it('TC-36 hiding, duplicating and deleting products', async () => {
    const camel = await editable('sunset-camel-trek');
    expect(
      (await admin.patch(`/admin/catalog/products/${camel.id}`, { status: 'hidden' })).status,
    ).toBe(200);
    expect((await client().get('/catalog/products/sunset-camel-trek')).status).toBe(404);

    const copy = await admin.post(`/admin/catalog/products/${camel.id}/duplicate`);
    expect(copy.status).toBe(201);
    expect(copy.body.status).toBe('hidden');
    expect(copy.body.slug).toBe('sunset-camel-trek-copy');
    expect(copy.body.variants).toHaveLength(camel.variants.length);

    const published = await admin.patch(`/admin/catalog/products/${copy.body.id}`, {
      status: 'published',
      slug: 'sunrise-camel-trek',
      title: { en: 'Sunrise camel trek', ar: 'رحلة الجمال عند الشروق' },
    });
    expect(published.status).toBe(200);
    const live = await client().get('/catalog/products/sunrise-camel-trek');
    expect(live.status).toBe(200);
    const availability = await client().get(
      `/catalog/products/${live.body.id}/availability?from=${DAY}&to=${DAY}`,
    );
    expect(JSON.stringify(availability.body)).toContain(DAY);

    expect((await admin.delete(`/admin/catalog/products/${copy.body.id}`)).status).toBe(200);
    expect((await client().get('/catalog/products/sunrise-camel-trek')).status).toBe(404);
  });

  it('TC-37 switching a service off hides it from the menu, listings and product pages', async () => {
    const categories = await admin.get('/admin/catalog/categories');
    const airport = categories.body.find(
      (row: { slug: string }) => row.slug === 'airport-transfers',
    );
    expect(
      (await admin.patch(`/admin/catalog/categories/${airport._id}`, { enabled: false })).status,
    ).toBe(200);
    const menu = await client().get('/catalog/categories');
    expect(menu.body.map((row: { slug: string }) => row.slug)).not.toContain('airport-transfers');
    const list = await client().get('/catalog/products?category=airport-transfers');
    expect(list.body.total).toBe(0);
    const all = await client().get('/catalog/products?pageSize=50');
    expect(
      all.body.items.some(
        (row: { categorySlug: string }) => row.categorySlug === 'airport-transfers',
      ),
    ).toBe(false);
    expect((await client().get('/catalog/products/airport-transfer-luxury-suv')).status).toBe(404);

    await admin.patch(`/admin/catalog/categories/${airport._id}`, {
      enabled: true,
      name: { en: 'Airport pick-up and drop-off', ar: 'الاستقبال والتوصيل من المطار' },
    });
    const back = await client().get('/catalog/categories');
    expect(
      back.body.find((row: { slug: string }) => row.slug === 'airport-transfers').name.en,
    ).toBe('Airport pick-up and drop-off');
  });

  it('TC-38 site settings and photo uploads', async () => {
    const defaults = await client().get('/site/settings');
    expect(defaults.body.sections.faq).toBe(true);

    const saved = await admin.send('PUT', '/admin/site', {
      contact: {
        phone: '+971 55 123 4567',
        whatsapp: '+971 55 123 4567',
        email: 'bookings@example.com',
        address: { en: 'Downtown Dubai', ar: 'وسط دبي' },
      },
      announcement: { enabled: false, text: { en: 'Eid offer', ar: 'عرض العيد' } },
      hero: {
        kicker: { en: '', ar: '' },
        title: { en: 'Dubai, your way.', ar: '' },
        body: { en: '', ar: '' },
      },
      sections: { faq: false, places: false },
    });
    expect(saved.status).toBe(200);
    const live = await client().get('/site/settings');
    expect(live.body.contact.whatsapp).toBe('971551234567');
    expect(live.body.announcement.enabled).toBe(false);
    expect(live.body.hero.title.en).toBe('Dubai, your way.');
    expect(live.body.sections).toMatchObject({ faq: false, places: false, fleet: true });

    expect(
      (await admin.send('PUT', '/admin/site', { contact: { email: 'not-an-email' } })).status,
    ).toBe(400);

    // 1x1 transparent PNG
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    const upload = await admin.post('/admin/assets', { dataUrl: png, name: 'pixel.png' });
    expect(upload.status).toBe(201);
    const photo = await client().get(upload.body.url.replace('/v1', ''));
    expect(photo.status).toBe(200);
    expect(photo.headers.get('content-type')).toBe('image/png');
    expect(photo.raw.subarray(1, 4).toString()).toBe('PNG');
    expect(
      (await admin.post('/admin/assets', { dataUrl: 'data:text/html;base64,PGI+' })).status,
    ).toBe(400);

    const suv = await editable('luxury-suv-with-driver');
    expect(
      (await admin.patch(`/admin/catalog/products/${suv.id}`, { imageKey: upload.body.url }))
        .status,
    ).toBe(200);
    const detail = await client().get('/catalog/products/luxury-suv-with-driver');
    expect(detail.body.imageKey).toBe(upload.body.url);
  });
});
