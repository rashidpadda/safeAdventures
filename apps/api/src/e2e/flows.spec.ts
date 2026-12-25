/**
 * End-to-end API tests. Each block maps to a case in docs/TEST_CASES.md (TC-xx).
 * Boots the real AppModule on in-memory MongoDB with the seeded catalog and the dev payment adapter.
 */
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { Product as ProductDoc } from '../schemas';
import {
  ADMIN,
  Client,
  TestApp,
  addDays,
  contact,
  dubaiToday,
  nextWeekday,
  nextWeekend,
  startApp,
} from './harness';
import { gulfDate } from '@safeadventures/shared';

jest.setTimeout(120_000);

let t: TestApp;
const client = () => new Client(t.base);

interface Product {
  id: string;
  variants: { id: string; slug: string; minPax: number }[];
  addons: { id: string; name: { en: string } }[];
}
const products: Record<string, Product> = {};

const WEEKDAY = nextWeekday(2);
const WEEKEND = nextWeekend(2);

function selection(
  slug: string,
  variant: string,
  pax: { adult: number; child?: number; infant?: number },
  extra: { date?: string; slot?: string; addons?: { id: string; qty: number }[] } = {},
) {
  const product = products[slug];
  return {
    productId: product.id,
    variantId: product.variants.find((row) => row.slug === variant)!.id,
    date: extra.date ?? WEEKDAY,
    slot: extra.slot ?? '15:00',
    pax: { adult: pax.adult, child: pax.child ?? 0, infant: pax.infant ?? 0 },
    addons: extra.addons ?? [],
  };
}

const safari = (pax: Parameters<typeof selection>[2], extra?: Parameters<typeof selection>[3]) =>
  selection('golden-hour-dune-safari', 'shared', pax, extra);
/** The camel trek is switched to on-request confirmation in beforeAll. */
const onRequest = () => selection('sunset-camel-trek', 'shared', { adult: 1 }, { slot: '16:00' });

/** Guest books and pays one item through the dev adapter. */
async function book(
  browser: Client,
  item: ReturnType<typeof selection>,
  email: string,
  promo?: string,
) {
  expect((await browser.post('/cart/items', item)).status).toBe(201);
  if (promo) expect((await browser.post('/cart/promo', { code: promo })).status).toBe(201);
  const start = await browser.post('/checkout/start', contact(email));
  expect(start.status).toBe(201);
  const paid = await browser.post('/payments/dev/confirm', { paymentId: start.body.payment.id });
  expect(paid.status).toBe(201);
  return { start: start.body, paid: paid.body };
}

async function seatsLeft(date: string, slot = '15:00') {
  const product = products['golden-hour-dune-safari'];
  const shared = product.variants.find((row) => row.slug === 'shared')!.id;
  const res = await client().get(
    `/catalog/products/${product.id}/availability?from=${date}&to=${date}`,
  );
  const variant = res.body.variants.find((row: { variantId: string }) => row.variantId === shared);
  return variant.days[0].slots.find((row: { time: string }) => row.time === slot)
    .remaining as number;
}

async function login(email: string, password: string) {
  const browser = client();
  const res = await browser.post('/auth/login', { email, password });
  expect(res.status).toBe(201);
  return browser;
}

beforeAll(async () => {
  t = await startApp();
  const productModel = t.app.get<Model<ProductDoc>>(getModelToken(ProductDoc.name));
  await productModel.updateOne(
    { slug: 'sunset-camel-trek' },
    { $set: { confirmationType: 'on_request' } },
  );
  for (const slug of [
    'golden-hour-dune-safari',
    'red-dune-buggy-session',
    'sunset-camel-trek',
    'private-majlis-camp',
  ]) {
    const res = await client().get(`/catalog/products/${slug}`);
    expect(res.status).toBe(200);
    products[slug] = res.body;
  }
});

afterAll(async () => {
  await t?.close();
});

// ─── 1. Catalog ─────────────────────────────────────────────────────────────

describe('Catalog', () => {
  it('TC-28 health reports Mongo up', async () => {
    const res = await client().get('/health');
    expect(res.body).toEqual({ ok: true, mongo: 'up' });
  });

  it('TC-29 lists Golden Hour in desert safaris, bookable, priced in fils', async () => {
    const res = await client().get('/catalog/products?category=desert-safaris');
    const card = res.body.items.find(
      (row: { slug: string }) => row.slug === 'golden-hour-dune-safari',
    );
    expect(card).toMatchObject({ bookable: true, fromPriceMinor: 24900, currencyBase: 'AED' });
  });

  it('TC-04 cards say whether hotel pickup is offered, from the pickup zones', async () => {
    const res = await client().get('/catalog/products?pageSize=24');
    const by = (slug: string) =>
      res.body.items.find((row: { slug: string }) => row.slug === slug) as
        { hotelPickup: boolean } | undefined;
    for (const row of res.body.items) expect(typeof row.hotelPickup).toBe('boolean');
    // A real zone: yes. A "No hotel pickup" note or no zones at all: no.
    expect(by('golden-hour-dune-safari')?.hotelPickup).toBe(true);
    expect(by('morning-dunes-sandboarding')?.hotelPickup).toBe(true);
    expect(by('red-dune-buggy-session')?.hotelPickup).toBe(false);
    expect(by('sunset-camel-trek')?.hotelPickup).toBe(false);
  });

  it('TC-01 home rails: categories, cities and featured groups are served', async () => {
    const [categories, cities, desert] = await Promise.all([
      client().get('/catalog/categories'),
      client().get('/catalog/cities'),
      client().get('/catalog/products?featured=desert'),
    ]);
    expect(categories.body.map((row: { slug: string }) => row.slug)).toContain('desert-safaris');
    expect(cities.body.map((row: { slug: string }) => row.slug)).toEqual(
      expect.arrayContaining(['dubai', 'abu-dhabi', 'sharjah']),
    );
    expect(desert.status).toBe(200);
  });

  it('TC-02 Arabic title is available on the product', async () => {
    const res = await client().get('/catalog/products/golden-hour-dune-safari');
    expect(res.body.title.ar).toBe('سفاري الكثبان في الساعة الذهبية');
  });

  it('TC-03 search finds the safari in English and Arabic', async () => {
    const en = await client().get('/search?q=dune');
    expect(en.body.products.map((row: { slug: string }) => row.slug)).toContain(
      'golden-hour-dune-safari',
    );
    const ar = await client().get(`/search?q=${encodeURIComponent('كثبان')}`);
    expect(ar.body.products.map((row: { slug: string }) => row.slug)).toContain(
      'golden-hour-dune-safari',
    );
  });

  it('TC-03 search treats regex characters literally', async () => {
    const res = await client().get(`/search?q=${encodeURIComponent('.*')}`);
    expect(res.status).toBe(200);
    expect(res.body.products).toEqual([]);
  });

  it('TC-04 listing filters: city, max price and private style', async () => {
    const slugs = async (query: string) =>
      (await client().get(`/catalog/products?category=desert-safaris&${query}`)).body.items.map(
        (row: { slug: string }) => row.slug,
      );
    expect(await slugs('city=sharjah')).toEqual(['fossil-rock-4x4-trip']);
    expect(await slugs('city=dubai')).toContain('golden-hour-dune-safari');
    expect(await slugs('maxPrice=20000')).not.toContain('golden-hour-dune-safari');
    expect(await slugs('kind=private')).toContain('golden-hour-dune-safari');
  });

  it('TC-04 desert cards carry their section, price basis and chips', async () => {
    const res = await client().get('/catalog/products?category=desert-safaris&pageSize=60');
    expect(res.body.total).toBeGreaterThanOrEqual(30);
    const buggy = res.body.items.find(
      (row: { slug: string }) => row.slug === 'buggy-1000cc-two-seat',
    );
    expect(buggy.safari).toMatchObject({
      section: 'buggy',
      basis: { en: 'Per buggy · 2 guests' },
    });
    expect(buggy.safari.tags.length).toBeGreaterThan(1);
    for (const row of res.body.items) expect(row.safari?.section).toBeTruthy();
  });

  it('TC-04 rejects an invalid sort or page size', async () => {
    expect((await client().get('/catalog/products?sort=cheapest')).status).toBe(400);
    expect((await client().get('/catalog/products?pageSize=500')).status).toBe(400);
  });

  it('TC-05 product page content, cancellation and meeting point', async () => {
    const res = await client().get('/catalog/products/golden-hour-dune-safari');
    const body = res.body;
    expect(body.cancellation).toMatchObject({ kind: 'free_until_hours', hours: 24 });
    expect(body.meetingPoint).toEqual(
      expect.objectContaining({ lat: expect.any(Number), lng: expect.any(Number) }),
    );
    for (const field of [
      'highlights',
      'itinerary',
      'inclusions',
      'exclusions',
      'whatToBring',
      'importantInfo',
      'safetyStandards',
    ]) {
      expect(body[field].length).toBeGreaterThan(0);
    }
    expect(body.faqs).toHaveLength(2);
    expect(body.variants.map((row: { slug: string }) => row.slug)).toEqual(['shared', 'private']);
    expect(body.addons.map((row: { name: { en: string } }) => row.name.en)).toContain(
      'Photo set from the lead',
    );
  });

  it('TC-27 unknown product slug is a 404, not a crash', async () => {
    expect((await client().get('/catalog/products/does-not-exist')).status).toBe(404);
  });

  it('TC-15 availability: two days ahead offers 15:00; today honours the 3-hour cutoff', async () => {
    const product = products['golden-hour-dune-safari'];
    const ahead = await client().get(
      `/catalog/products/${product.id}/availability?from=${WEEKDAY}&to=${WEEKDAY}`,
    );
    const slot = ahead.body.variants[0].days[0].slots[0];
    expect(slot).toMatchObject({ time: '15:00', bookable: true });

    const today = dubaiToday();
    const res = await client().get(
      `/catalog/products/${product.id}/availability?from=${today}&to=${today}`,
    );
    const todaySlot = res.body.variants[0].days[0].slots[0];
    const start = new Date(`${today}T15:00:00+04:00`).getTime();
    const insideCutoff = Date.now() > start - 180 * 60 * 1000;
    if (insideCutoff) expect(todaySlot.bookable).toBe(false);
    else expect(todaySlot.bookable).toBe(true);
  });
});

// ─── 2. Quote and cart ──────────────────────────────────────────────────────

describe('Quote', () => {
  const quote = async (body: unknown) => (await client().post('/pricing/quote', body)).body.quote;

  it('TC-07 weekday: 2 adults + 1 child + free infant = AED 672.00', async () => {
    const q = await quote(safari({ adult: 2, child: 1, infant: 1 }));
    expect(q.ok).toBe(true);
    expect(q.totalMinor).toBe(67200);
    expect(q.lines.find((line: { code: string }) => line.code === 'infant').totalMinor).toBe(0);
  });

  it('TC-08 weekend: 2 adults = AED 572.70 (15% uplift)', async () => {
    const q = await quote(safari({ adult: 2 }, { date: WEEKEND }));
    expect(q.totalMinor).toBe(57270);
  });

  it('TC-08 weekend child price is AED 200.10', async () => {
    const q = await quote(safari({ adult: 1, child: 1 }, { date: WEEKEND }));
    expect(q.totalMinor).toBe(28635 + 20010);
  });

  it('TC-09 private vehicle is charged once for 2 or 4 guests', async () => {
    const two = await quote(selection('golden-hour-dune-safari', 'private', { adult: 2 }));
    const four = await quote(selection('golden-hour-dune-safari', 'private', { adult: 4 }));
    expect(two.totalMinor).toBe(89900);
    expect(four.totalMinor).toBe(89900);
  });

  it('TC-09 private vehicle below minimum 2 guests is refused', async () => {
    const q = await quote(selection('golden-hour-dune-safari', 'private', { adult: 1 }));
    expect(q.errors).toContain('MIN_PAX');
    const res = await client().post(
      '/cart/items',
      selection('golden-hour-dune-safari', 'private', { adult: 1 }),
    );
    expect(res.status).toBe(409);
  });

  it('TC-10 a child without an adult is refused', async () => {
    const q = await quote(safari({ adult: 0, child: 1 }));
    expect(q.errors).toContain('NO_ADULT');
    expect((await client().post('/cart/items', safari({ adult: 0, child: 1 }))).status).toBe(409);
  });

  it('TC-10 buggy refuses children, accepts one adult at AED 349.00', async () => {
    const child = selection(
      'red-dune-buggy-session',
      'driver',
      { adult: 1, child: 1 },
      { slot: '09:00' },
    );
    const q = await quote(child);
    expect(q.errors).toContain('CHILD_NOT_ALLOWED');
    expect((await client().post('/cart/items', child)).status).toBe(409);
    const adult = await quote(
      selection('red-dune-buggy-session', 'driver', { adult: 1 }, { slot: '09:00' }),
    );
    expect(adult.totalMinor).toBe(34900);
  });

  it('TC-11 photo add-on adds AED 75.00 once', async () => {
    const photo = products['golden-hour-dune-safari'].addons.find(
      (row) => row.name.en === 'Photo set from the lead',
    )!;
    const q = await quote(safari({ adult: 1 }, { addons: [{ id: photo.id, qty: 1 }] }));
    expect(q.totalMinor).toBe(32400);
  });

  it('rejects add-on quantity above the maximum', async () => {
    const photo = products['golden-hour-dune-safari'].addons.find(
      (row) => row.name.en === 'Photo set from the lead',
    )!;
    const q = await quote(safari({ adult: 1 }, { addons: [{ id: photo.id, qty: 2 }] }));
    expect(q.errors).toContain('ADDON_QTY');
  });

  it('rejects a slot the variant does not run', async () => {
    const res = await client().post('/pricing/quote', safari({ adult: 1 }, { slot: '10:00' }));
    expect(res.body.availability.bookable).toBe(false);
  });

  it('rejects a date beyond the inventory window', async () => {
    const res = await client().post(
      '/pricing/quote',
      safari({ adult: 1 }, { date: addDays(dubaiToday(), 60) }),
    );
    expect(res.body.availability.bookable).toBe(false);
  });

  it('validates the selection payload', async () => {
    expect(
      (await client().post('/pricing/quote', { ...safari({ adult: 1 }), date: '08/12/2026' }))
        .status,
    ).toBe(400);
    expect(
      (await client().post('/pricing/quote', { ...safari({ adult: 1 }), productId: 'nope' }))
        .status,
    ).toBe(400);
    expect((await client().post('/pricing/quote', safari({ adult: 21 }))).status).toBe(400);
    expect(
      (await client().post('/pricing/quote', { ...safari({ adult: 1 }), priceMinor: 1 })).status,
    ).toBe(400);
  });

  it('a product id paired with another product’s variant has no price', async () => {
    const mixed = {
      ...safari({ adult: 1 }),
      variantId: products['red-dune-buggy-session'].variants[0].id,
    };
    const res = await client().post('/pricing/quote', mixed);
    expect(res.body.quote.errors).toContain('NO_PRICE');
  });
});

describe('Cart', () => {
  it('TC-12 promo codes, VAT and removing the last item', async () => {
    const browser = client();
    const added = await browser.post('/cart/items', safari({ adult: 1 }));
    expect(added.status).toBe(201);
    expect(browser.cookies.has('sa_guest')).toBe(true);
    expect(added.body.totals.totalMinor).toBe(24900);

    const nope = await browser.post('/cart/promo', { code: 'NOPE' });
    expect(nope.status).toBe(400);
    expect((await browser.get('/cart')).body.totals.totalMinor).toBe(24900);

    const promo = await browser.post('/cart/promo', { code: 'welcome10' });
    expect(promo.body.promoCode).toBe('WELCOME10');
    expect(promo.body.totals).toMatchObject({
      subtotalMinor: 24900,
      discountMinor: 2490,
      taxMinor: 1067,
      totalMinor: 22410,
    });

    const cleared = await browser.delete('/cart/promo');
    expect(cleared.body.totals.totalMinor).toBe(24900);

    const itemId = added.body.items[0].id;
    const empty = await browser.delete(`/cart/items/${itemId}`);
    expect(empty.body.items).toHaveLength(0);
    expect(empty.body.totals.totalMinor).toBe(0);
  });

  it('a fresh guest sees an empty cart without a cookie being created', async () => {
    const browser = client();
    const res = await browser.get('/cart');
    expect(res.body).toMatchObject({ id: null, items: [] });
    expect(browser.cookies.has('sa_guest')).toBe(false);
  });

  it('updates an item and re-prices it', async () => {
    const browser = client();
    const added = await browser.post('/cart/items', safari({ adult: 1 }));
    const id = added.body.items[0].id;
    const updated = await browser.patch(`/cart/items/${id}`, safari({ adult: 2 }));
    expect(updated.body.totals.totalMinor).toBe(49800);
    expect((await browser.patch('/cart/items/missing', safari({ adult: 2 }))).status).toBe(404);
  });

  it('caps the cart at 10 items', async () => {
    const browser = client();
    for (let i = 0; i < 10; i += 1)
      expect((await browser.post('/cart/items', safari({ adult: 1 }))).status).toBe(201);
    const eleventh = await browser.post('/cart/items', safari({ adult: 1 }));
    expect(eleventh.status).toBe(400);
  });

  it('one guest cannot see another guest’s cart', async () => {
    const a = client();
    await a.post('/cart/items', safari({ adult: 1 }));
    const b = client();
    await b.post('/cart/items', safari({ adult: 2 }));
    expect((await a.get('/cart')).body.totals.totalMinor).toBe(24900);
    expect((await b.get('/cart')).body.totals.totalMinor).toBe(49800);
  });
});

// ─── 3. Guest checkout ──────────────────────────────────────────────────────

/** Ids handed from one block to the next, like the manual plan reuses TC-13 and TC-16 bookings. */
const shared: {
  reference?: string;
  email?: string;
  orderId?: string;
  total?: number;
  onRequestId?: string;
  onRequestRef?: string;
  onRequestEmail?: string;
  customerEmail?: string;
} = {};

describe('Guest checkout', () => {
  it('TC-31 checkout with no cart cookie is refused and creates no order', async () => {
    const res = await client().post('/checkout/start', contact('nobody@example.com'));
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
  });

  it('TC-31 checkout with an empty cart is refused', async () => {
    const browser = client();
    const added = await browser.post('/cart/items', safari({ adult: 1 }));
    await browser.delete(`/cart/items/${added.body.items[0].id}`);
    const res = await browser.post('/checkout/start', contact('empty@example.com'));
    expect(res.status).toBe(400);
  });

  it('checkout validates contact details', async () => {
    const browser = client();
    await browser.post('/cart/items', safari({ adult: 1 }));
    const bad = contact('not-an-email');
    expect((await browser.post('/checkout/start', bad)).status).toBe(400);
    const noLead = { ...contact('ok@example.com'), lead: { firstName: '', lastName: '' } };
    expect((await browser.post('/checkout/start', noLead)).status).toBe(400);
  });

  it('TC-13 dev payment confirms, issues a voucher, empties the cart and sends the email', async () => {
    const browser = client();
    const email = `Guest.${Date.now()}@Example.com`;
    const before = await seatsLeft(WEEKDAY);
    const { start, paid } = await book(browser, safari({ adult: 1 }), email, 'WELCOME10');

    expect(start.payment.provider).toBe('dev');
    expect(start.reference).toMatch(/^SA-[A-Z2-9]{8}$/);
    expect(start.totals).toMatchObject({
      subtotalMinor: 24900,
      discountMinor: 2490,
      taxMinor: 1067,
      totalMinor: 22410,
    });
    expect(paid.status).toBe('confirmed');
    expect(paid.email).toBe(email.toLowerCase());

    expect((await browser.get('/cart')).body.items).toHaveLength(0);
    expect(await seatsLeft(WEEKDAY)).toBe(before - 1);

    const order = await client().get(
      `/orders/lookup?email=${encodeURIComponent(email)}&reference=${start.reference}`,
    );
    expect(order.status).toBe(200);
    expect(order.body.travellers).toHaveLength(2);
    expect(order.body.vouchers).toHaveLength(1);
    const voucher = order.body.vouchers[0];
    expect(voucher.code).toMatch(/^V-[A-Z2-9]{10}$/);
    expect(voucher.qrData).toBe(`SAV|${start.reference}|${voucher.code}`);

    const pdf = await client().get(
      `/vouchers/${voucher.code}/pdf?email=${encodeURIComponent(email)}&reference=${start.reference}`,
    );
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get('content-type')).toContain('application/pdf');
    expect(pdf.headers.get('content-disposition')).toContain(`${voucher.code}.pdf`);
    expect(pdf.raw.subarray(0, 4).toString()).toBe('%PDF');

    const mail = t.mail.sent.find((row) => row.reference === start.reference)!;
    expect(mail.to).toBe(email.toLowerCase());
    expect(mail.heading).toBe('You are booked.');
    expect(mail.total).toBe('Total paid AED 224.10');

    Object.assign(shared, {
      reference: start.reference,
      email,
      orderId: start.orderId,
      total: 22410,
    });
  });

  it('TC-13 confirming the same payment twice does not double-book or re-send', async () => {
    const browser = client();
    const email = `twice.${Date.now()}@example.com`;
    const before = await seatsLeft(WEEKDAY);
    const { start } = await book(browser, safari({ adult: 1 }), email);
    await browser.post('/payments/dev/confirm', { paymentId: start.payment.id });
    expect(await seatsLeft(WEEKDAY)).toBe(before - 1);
    expect(t.mail.sent.filter((row) => row.reference === start.reference)).toHaveLength(1);
    const order = await client().get(`/orders/lookup?email=${email}&reference=${start.reference}`);
    expect(order.body.vouchers).toHaveLength(1);
  });

  it('TC-14 the client cannot send its own price; totals come from the server', async () => {
    const browser = client();
    await browser.post('/cart/items', safari({ adult: 1 }));
    const tampered = await browser.post('/checkout/start', {
      ...contact('tamper@example.com'),
      totalMinor: 100,
    });
    expect(tampered.status).toBe(400);
    const tamperedItem = await browser.post('/cart/items', {
      ...safari({ adult: 1 }),
      lineTotalMinor: 100,
    });
    expect(tamperedItem.status).toBe(400);
    const honest = await browser.post('/checkout/start', contact('tamper@example.com'));
    expect(honest.body.totals.totalMinor).toBe(24900);
  });

  it('checkout holds seats for 15 minutes; restarting checkout releases the old hold', async () => {
    const browser = client();
    const before = await seatsLeft(WEEKDAY);
    await browser.post('/cart/items', safari({ adult: 2 }));
    expect(await seatsLeft(WEEKDAY)).toBe(before);

    const first = await browser.post('/checkout/start', contact('hold@example.com'));
    const minutes = (new Date(first.body.expiresAt).getTime() - Date.now()) / 60000;
    expect(minutes).toBeGreaterThan(14);
    expect(minutes).toBeLessThanOrEqual(15);
    expect(await seatsLeft(WEEKDAY)).toBe(before - 2);

    await browser.post('/checkout/start', contact('hold@example.com'));
    expect(await seatsLeft(WEEKDAY)).toBe(before - 2);
    const stale = await client().get(
      `/orders/lookup?email=hold@example.com&reference=${first.body.reference}`,
    );
    expect(stale.body.status).toBe('failed');
  });

  it('refuses checkout when the slot does not have enough seats left', async () => {
    const date = addDays(dubaiToday(), 20); // a slot no other test touches
    const left = await seatsLeft(date);
    const a = client();
    // Fill the slot to one seat, six guests at a time (the variant maximum).
    let remaining = left;
    while (remaining > 1) {
      const n = Math.min(6, remaining - 1);
      await book(a, safari({ adult: n }, { date }), 'filler@example.com');
      remaining -= n;
    }
    expect(await seatsLeft(date)).toBe(1);
    const b = client();
    const res = await b.post('/cart/items', safari({ adult: 2 }, { date }));
    expect(res.status).toBe(409);
    expect(res.body.availability.reason).toBe('INSUFFICIENT');
  });

  it('TC-16 on-request product is paid, not confirmed, and WELCOME10 does not apply under AED 200', async () => {
    const browser = client();
    const email = `camel.${Date.now()}@example.com`;
    const { start, paid } = await book(browser, onRequest(), email, 'WELCOME10');
    expect(start.totals).toMatchObject({
      subtotalMinor: 15900,
      discountMinor: 0,
      totalMinor: 15900,
    });
    expect(paid.status).toBe('paid');
    const mail = t.mail.sent.find((row) => row.reference === start.reference)!;
    expect(mail.heading).toBe('Payment received. Awaiting confirmation.');
    Object.assign(shared, {
      onRequestId: start.orderId,
      onRequestRef: start.reference,
      onRequestEmail: email,
    });
  });

  it('dev confirm rejects unknown payments', async () => {
    const res = await client().post('/payments/dev/confirm', {
      paymentId: '000000000000000000000000',
    });
    expect(res.status).toBe(404);
    expect((await client().post('/payments/dev/confirm', { paymentId: 'abc' })).status).toBe(400);
  });

  it('webhooks reject unknown providers and unsigned Stripe calls', async () => {
    expect((await client().post('/payments/webhook/paypal', {})).status).toBe(400);
    expect((await client().post('/payments/webhook/stripe', {})).status).toBe(400);
  });
});

// ─── 4. Find booking, account, wishlist ─────────────────────────────────────

describe('Find booking', () => {
  it('TC-17 the right email and reference open the booking, case-insensitively', async () => {
    const res = await client().get(
      `/orders/lookup?email=${encodeURIComponent(shared.email!.toUpperCase())}&reference=${shared.reference}`,
    );
    expect(res.status).toBe(200);
    expect(res.body.reference).toBe(shared.reference);
  });

  it('TC-17 a wrong email is not found', async () => {
    const res = await client().get(
      `/orders/lookup?email=wrong@example.com&reference=${shared.reference}`,
    );
    expect(res.status).toBe(404);
  });

  it('TC-17 lookup requires a valid email', async () => {
    expect(
      (await client().get(`/orders/lookup?email=nope&reference=${shared.reference}`)).status,
    ).toBe(400);
  });

  it('TC-17 the voucher PDF needs the matching email', async () => {
    const order = await client().get(
      `/orders/lookup?email=${shared.email}&reference=${shared.reference}`,
    );
    const code = order.body.vouchers[0].code;
    const res = await client().get(
      `/vouchers/${code}/pdf?email=wrong@example.com&reference=${shared.reference}`,
    );
    expect(res.status).toBe(404);
  });
});

describe('Account', () => {
  const email = `customer.${Date.now()}@example.com`;
  let customer: Client;

  it('TC-18 weak passwords are rejected', async () => {
    const short = await client().post('/auth/register', {
      name: 'Test Guest',
      email,
      password: 'short',
    });
    expect(short.status).toBe(400);
    const noDigit = await client().post('/auth/register', {
      name: 'Test Guest',
      email,
      password: 'longpassword',
    });
    expect(noDigit.status).toBe(400);
    expect(noDigit.body.message).toBe('PASSWORD_WEAK');
  });

  it('TC-18 register signs in, a guest cart and wishlist carry over', async () => {
    customer = client();
    await customer.post('/cart/items', safari({ adult: 1 }));
    const res = await customer.post('/auth/register', {
      name: 'Test Guest',
      email,
      password: 'SafeGuest!2026',
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ email, role: 'customer', emailVerified: true });
    expect(customer.cookies.has('sa_access')).toBe(true);
    expect(customer.cookies.has('sa_refresh')).toBe(true);
    expect((await customer.get('/cart')).body.items).toHaveLength(1);
  });

  it('TC-18 the same email cannot register twice, in any case', async () => {
    const res = await client().post('/auth/register', {
      name: 'Other',
      email: email.toUpperCase(),
      password: 'SafeGuest!2026',
    });
    expect(res.status).toBe(409);
  });

  it('TC-18 wrong password and unknown email look the same', async () => {
    const wrong = await client().post('/auth/login', { email, password: 'Wrong!2026x' });
    const unknown = await client().post('/auth/login', {
      email: 'ghost@example.com',
      password: 'Wrong!2026x',
    });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it('TC-18 forgot password answers the same for known and unknown emails, and the reset link works once', async () => {
    const before = t.mail.sent.length;
    const unknown = await client().post('/auth/forgot', { email: 'ghost@example.com' });
    expect(unknown.body).toEqual({ ok: true });
    expect(t.mail.sent.length).toBe(before);

    const known = await client().post('/auth/forgot', { email });
    expect(known.body).toEqual({ ok: true });
    const link = t.mail.sent.at(-1)!.lines[0];
    expect(link).toMatch(/^http:\/\/localhost:3000\/en\/reset\?token=[a-f0-9]{48}$/);
    const token = new URL(link).searchParams.get('token')!;

    expect((await client().post('/auth/reset', { token, password: 'weakweak' })).status).toBe(400);
    expect((await client().post('/auth/reset', { token, password: 'NewGuest!2026' })).status).toBe(
      201,
    );
    expect((await client().post('/auth/reset', { token, password: 'Another!2026' })).status).toBe(
      400,
    );
    expect((await client().post('/auth/login', { email, password: 'SafeGuest!2026' })).status).toBe(
      401,
    );
    customer = await login(email, 'NewGuest!2026');
  });

  it('TC-19 wishlist merges and de-duplicates after login', async () => {
    await customer.post('/me/wishlist', { slugs: ['golden-hour-dune-safari'] });
    const res = await customer.post('/me/wishlist', {
      slugs: ['golden-hour-dune-safari', 'private-majlis-camp'],
    });
    expect(res.body.slugs).toEqual(['golden-hour-dune-safari', 'private-majlis-camp']);
    expect((await customer.get('/me/wishlist')).body.slugs).toHaveLength(2);
  });

  it('TC-19 wishlist delete removes one slug, is repeatable and needs a login', async () => {
    const removed = await customer.delete('/me/wishlist/golden-hour-dune-safari');
    expect(removed.status).toBe(204);
    expect((await customer.get('/me/wishlist')).body.slugs).toEqual(['private-majlis-camp']);
    // Removing it again, or a slug that was never saved, is still a 204 and changes nothing.
    expect((await customer.delete('/me/wishlist/golden-hour-dune-safari')).status).toBe(204);
    expect((await customer.delete('/me/wishlist/never-saved')).status).toBe(204);
    expect((await customer.get('/me/wishlist')).body.slugs).toEqual(['private-majlis-camp']);
    // Add-only union is unchanged: adding it back works.
    await customer.post('/me/wishlist', { slugs: ['golden-hour-dune-safari'] });
    expect((await customer.get('/me/wishlist')).body.slugs).toHaveLength(2);
    expect((await client().delete('/me/wishlist/private-majlis-camp')).status).toBe(401);
  });

  it('TC-20 the profile carries the account creation time for "Member since"', async () => {
    const me = await customer.get('/me');
    expect(me.status).toBe(200);
    expect(typeof me.body.createdAt).toBe('string');
    const age = Date.now() - new Date(me.body.createdAt).getTime();
    expect(age).toBeGreaterThanOrEqual(0);
    expect(age).toBeLessThan(10 * 60 * 1000);
  });

  it('TC-20 profile phone persists', async () => {
    await customer.patch('/me', { phone: '+971509998877' });
    const me = await customer.get('/me');
    expect(me.body.phone).toBe('+971509998877');
  });

  it('TC-20 saved travellers can be added and removed', async () => {
    const added = await customer.post('/me/travellers', { firstName: 'Omar', lastName: 'Test' });
    const traveller = added.body.savedTravellers[0];
    expect(traveller).toMatchObject({ firstName: 'Omar', lastName: 'Test' });
    const removed = await customer.delete(`/me/travellers/${traveller.id}`);
    expect(removed.body.savedTravellers).toHaveLength(0);
  });

  it('TC-20 bookings made while logged in appear in the account; guest bookings with the same email do not', async () => {
    await book(client(), safari({ adult: 1 }), email);
    const res = await customer.post('/checkout/start', contact(email));
    expect(res.status).toBe(201);
    await customer.post('/payments/dev/confirm', { paymentId: res.body.payment.id });
    const mine = await customer.get('/me/orders');
    expect(mine.body.map((row: { reference: string }) => row.reference)).toEqual([
      res.body.reference,
    ]);
  });

  it('/me and /me/orders need a login', async () => {
    expect((await client().get('/me')).status).toBe(401);
    expect((await client().get('/me/orders')).status).toBe(401);
  });

  it('a forged access cookie is ignored', async () => {
    const forged = client();
    forged.cookies.set('sa_access', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4Iiwicm9sZSI6ImFkbWluIn0.bad');
    expect((await forged.get('/me')).status).toBe(401);
    expect((await forged.get('/admin/dashboard?date=2030-01-01')).status).toBe(401);
  });

  it('refresh issues a new access cookie; logout clears both', async () => {
    const browser = await login(email, 'NewGuest!2026');
    browser.cookies.delete('sa_access');
    expect((await browser.post('/auth/refresh')).status).toBe(201);
    expect((await browser.get('/me')).status).toBe(200);
    await browser.post('/auth/logout');
    expect(browser.cookies.has('sa_access')).toBe(false);
    expect((await browser.get('/me')).status).toBe(401);
    expect((await client().post('/auth/refresh')).status).toBe(401);
  });

  it('TC-30 Google sign-in is not live yet', async () => {
    expect((await client().post('/auth/google', {})).status).toBe(501);
  });

  it('deleting an account anonymises it and blocks login', async () => {
    const throwaway = `delete.${Date.now()}@example.com`;
    const browser = client();
    await browser.post('/auth/register', {
      name: 'Delete Me',
      email: throwaway,
      password: 'Delete!2026',
    });
    expect((await browser.delete('/me')).status).toBe(200);
    expect(
      (await client().post('/auth/login', { email: throwaway, password: 'Delete!2026' })).status,
    ).toBe(401);
  });

  // Exposed for the admin block.
  afterAll(() => {
    shared.customerEmail = email;
  });
});

// ─── 5. Admin ───────────────────────────────────────────────────────────────

describe('Admin', () => {
  let admin: Client;

  beforeAll(async () => {
    admin = await login(ADMIN.email, ADMIN.password);
  });

  it('TC-32 admin routes need a login (401) and the admin role (403)', async () => {
    expect((await client().get('/admin/dashboard?date=2030-01-01')).status).toBe(401);
    const customer = await login(shared.customerEmail!, 'NewGuest!2026');
    expect((await customer.get('/admin/dashboard?date=2030-01-01')).status).toBe(403);
  });

  it('TC-21 a customer cannot list orders or cancel through admin', async () => {
    const customer = await login(shared.customerEmail!, 'NewGuest!2026');
    expect((await customer.get('/admin/orders')).status).toBe(403);
    expect((await customer.post(`/admin/orders/${shared.orderId}/cancel`)).status).toBe(403);
  });

  it('TC-22 admin sees today’s bookings, revenue and the guest order', async () => {
    const day = await admin.get(`/admin/dashboard?date=${gulfDate(new Date())}`);
    expect(day.body.newBookings).toBeGreaterThanOrEqual(1);
    expect(day.body.revenueMinor).toBeGreaterThanOrEqual(shared.total!);

    const orders = await admin.get('/admin/orders');
    const row = orders.body.items.find(
      (order: { reference: string }) => order.reference === shared.reference,
    );
    expect(row).toMatchObject({ status: 'confirmed', totalMinor: 22410 });
  });

  it('TC-23 admin cancel refunds in full, frees the seat, is audited, and is not repeated', async () => {
    const before = await seatsLeft(WEEKDAY);
    const request = { reason: 'Guest asked', refundMinor: 22410 };
    const res = await admin.post(`/admin/orders/${shared.orderId}/cancel`, request);
    expect(res.body).toEqual({ status: 'refunded', refundMinor: 22410 });
    expect(await seatsLeft(WEEKDAY)).toBe(before + 1);

    const lookup = await client().get(
      `/orders/lookup?email=${shared.email}&reference=${shared.reference}`,
    );
    expect(lookup.body.status).toBe('refunded');

    const again = await admin.post(`/admin/orders/${shared.orderId}/cancel`, request);
    expect([again.status, again.body.code]).toEqual([409, 'ORDER_CLOSED']);
    expect(await seatsLeft(WEEKDAY)).toBe(before + 1);

    const audit = await admin.get('/admin/audit');
    expect(
      audit.body.items.filter(
        (row: { action: string; entityId: string }) =>
          row.action === 'order.cancel' && row.entityId === shared.orderId,
      ).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('admin can add a note to an order', async () => {
    expect(
      (await admin.post(`/admin/orders/${shared.orderId}/notes`, { text: 'Called the guest' }))
        .body,
    ).toEqual({ ok: true });
    expect((await admin.post(`/admin/orders/${shared.orderId}/notes`, { text: '' })).status).toBe(
      400,
    );
  });

  it('admin product list includes every seeded product', async () => {
    const res = await admin.get('/admin/products');
    expect(res.body.length).toBeGreaterThanOrEqual(4);
  });

  it('cancelling an unknown order is a 404', async () => {
    const unknown = '/admin/orders/000000000000000000000000/cancel';
    expect((await admin.post(unknown, { reason: 'x', refundMinor: 0 })).status).toBe(404);
  });
});

describe('Customer cancel (TC-24)', () => {
  it('cancels inside the free window and refunds the line total', async () => {
    const email = `cancel.${Date.now()}@example.com`;
    const { start } = await book(client(), safari({ adult: 1 }), email);
    const before = await seatsLeft(WEEKDAY);
    const lookup = await client().get(`/orders/lookup?email=${email}&reference=${start.reference}`);

    expect(
      (await client().post(`/orders/${lookup.body.id}/cancel`, { email: 'someone@else.com' }))
        .status,
    ).toBe(403);
    expect((await client().post(`/orders/${lookup.body.id}/cancel`, {})).status).toBe(403);

    const res = await client().post(`/orders/${lookup.body.id}/cancel`, { email });
    expect(res.body).toEqual({ status: 'refunded', refundMinor: 24900 });
    expect(await seatsLeft(WEEKDAY)).toBe(before + 1);
    const after = await client().get(`/orders/lookup?email=${email}&reference=${start.reference}`);
    expect(after.body.status).toBe('refunded');
  });

  it('refunds the discounted amount when WELCOME10 was used', async () => {
    const email = `cancel10.${Date.now()}@example.com`;
    const { start } = await book(client(), safari({ adult: 1 }), email, 'WELCOME10');
    const res = await client().post(`/orders/${start.orderId}/cancel`, { email });
    expect(res.body).toEqual({ status: 'refunded', refundMinor: 22410 });
  });

  it('refunds the on-request order in full while still awaiting confirmation', async () => {
    const email = shared.onRequestEmail!;
    const res = await client().post(`/orders/${shared.onRequestId}/cancel`, { email });
    expect(res.body).toEqual({ status: 'refunded', refundMinor: 15900 });
    const lookup = await client().get(
      `/orders/lookup?email=${email}&reference=${shared.onRequestRef}`,
    );
    expect(lookup.body.status).toBe('refunded');
  });

  it('cancelling an unpaid order releases its seat hold', async () => {
    const browser = client();
    const email = `unpaid.${Date.now()}@example.com`;
    const before = await seatsLeft(WEEKDAY);
    await browser.post('/cart/items', safari({ adult: 1 }));
    const start = await browser.post('/checkout/start', contact(email));
    expect(await seatsLeft(WEEKDAY)).toBe(before - 1);
    const res = await client().post(`/orders/${start.body.orderId}/cancel`, { email });
    expect(res.body.status).toBe('cancelled');
    expect(await seatsLeft(WEEKDAY)).toBe(before);
  });
});

// ─── 6. Content and forms ───────────────────────────────────────────────────

describe('Content', () => {
  it('TC-25 three journal posts in English and Arabic', async () => {
    const res = await client().get('/blog');
    expect(res.body).toHaveLength(3);
    for (const post of res.body) {
      expect(post.title.en).toBeTruthy();
      expect(post.title.ar).toBeTruthy();
    }
    const one = await client().get(`/blog/${res.body[0].slug}`);
    expect(one.body.slug).toBe(res.body[0].slug);
    expect((await client().get('/blog/no-such-post')).status).toBe(404);
  });

  it('TC-26 newsletter accepts the same email twice', async () => {
    expect((await client().post('/newsletter', { email: 'news@example.com' })).body).toEqual({
      ok: true,
    });
    expect(
      (await client().post('/newsletter', { email: 'NEWS@example.com', locale: 'ar' })).body,
    ).toEqual({ ok: true });
    expect((await client().post('/newsletter', { email: 'nope' })).status).toBe(400);
    expect((await client().post('/newsletter', { email: 'a@b.com', locale: 'fr' })).status).toBe(
      400,
    );
  });

  it('TC-26 contact and groups forms', async () => {
    const message = {
      name: 'Test Guest',
      email: 'contact@example.com',
      message: 'Hello, a question about pickups.',
    };
    expect((await client().post('/contact', { kind: 'contact', ...message })).body).toEqual({
      ok: true,
    });
    expect((await client().post('/contact', { kind: 'events', ...message })).body).toEqual({
      ok: true,
    });
    expect(
      (await client().post('/contact', { kind: 'contact', ...message, message: 'short' })).status,
    ).toBe(400);
    expect((await client().post('/contact', { kind: 'spam', ...message })).status).toBe(400);
    expect((await client().post('/contact', {})).status).toBe(400);
  });

  it('TC-26 trade application is stored as pending', async () => {
    const body = {
      companyName: 'Test Travel LLC',
      licenceNo: 'DXB-12345',
      email: 'trade@example.com',
      phone: '+97141234567',
      message: 'We send around forty guests a month.',
    };
    expect((await client().post('/partners/apply', body)).body).toEqual({
      ok: true,
      status: 'pending',
    });
    expect((await client().post('/partners/apply', { ...body, licenceNo: '' })).status).toBe(400);
  });
});
