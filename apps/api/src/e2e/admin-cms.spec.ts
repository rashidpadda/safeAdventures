/**
 * Admin content management and safari pickup notes, end to end against an in-memory database.
 * Covers TC-33 to TC-38 and TC-41 to TC-42 in docs/TEST_CASES.md.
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

/** A change to a tour is made on the version last read. */
const change = (tour: { id: string; updatedAt: string }, body: object) =>
  admin.patch(`/admin/catalog/products/${tour.id}`, { updatedAt: tour.updatedAt, ...body });

beforeAll(async () => {
  t = await startApp();
  admin = await login(ADMIN.email, ADMIN.password);
});

afterAll(async () => {
  await t?.close();
});

describe('Safari pickup', () => {
  it('TC-33 an evening safari can be booked and paid with a pickup note', async () => {
    const detail = await client().get('/catalog/products/classic-evening-safari');
    expect(detail.body.safari.section).toBe('evening');
    const browser = client();
    const add = await browser.post('/cart/items', {
      productId: detail.body.id,
      variantId: detail.body.variants[0].id,
      date: DAY,
      slot: '14:30',
      pax: { adult: 2, child: 1, infant: 0 },
      addons: [],
    });
    expect(add.status).toBe(201);
    const start = await browser.post('/checkout/start', {
      ...contact('pickup@example.com'),
      pickup: 'Hotel lobby, Dubai Marina',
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

  it('TC-35 a price change in admin shows on the card, the quote and the product page', async () => {
    const buggy = await editable('buggy-1000cc-two-seat');
    const long = buggy.variants.find((row: { slug: string }) => row.slug === '120');
    const photo = buggy.addons.find((row: { slug: string }) => row.slug === 'photo');
    const root = `/admin/catalog/products/${buggy.id}`;
    const title = { en: '1000cc buggy, two hours', ar: 'باغي ١٠٠٠ سي سي، ساعتان' };
    expect((await change(buggy, { title })).status).toBe(200);
    const priced = await admin.patch(`${root}/variants/${long.id}`, {
      updatedAt: long.updatedAt,
      prices: [{ paxType: 'vehicle', amountMinor: 155000 }],
    });
    expect(priced.status).toBe(200);
    expect((await admin.patch(`${root}/addons/${photo.id}`, { priceMinor: 9000 })).status).toBe(
      200,
    );

    const list = await client().get('/catalog/products?category=desert-safaris&pageSize=60');
    const card = list.body.items.find(
      (row: { slug: string }) => row.slug === 'buggy-1000cc-two-seat',
    );
    expect(card.title.en).toBe('1000cc buggy, two hours');
    expect(card.safari.section).toBe('buggy');

    const detail = await client().get('/catalog/products/buggy-1000cc-two-seat');
    expect(
      detail.body.addons.find((row: { priceMinor: number }) => row.priceMinor === 9000),
    ).toBeTruthy();

    const quote = await client().post('/pricing/quote', {
      productId: buggy.id,
      variantId: long.id,
      date: DAY,
      slot: '08:00',
      pax: { adult: 2, child: 0, infant: 0 },
      addons: [],
    });
    expect(quote.body.quote.totalMinor).toBe(155000);
  });

  it('TC-35 bad input is refused with a clear message', async () => {
    const buggy = await editable('buggy-1000cc-turbo');
    const [first] = buggy.variants;
    const patch = (body: object) => change(buggy, body);
    const patchPackage = (body: object) =>
      admin.patch(`/admin/catalog/products/${buggy.id}/variants/${first.id}`, {
        updatedAt: first.updatedAt,
        ...body,
      });
    expect((await patch({ title: { en: '', ar: 'x' } })).status).toBe(400);
    expect((await patch({ status: 'live' })).status).toBe(400);
    expect((await patch({ slug: 'Has Spaces' })).status).toBe(400);
    expect((await patch({ slug: 'golden-hour-dune-safari' })).status).toBe(409);
    expect((await patchPackage({ prices: [{ paxType: 'vehicle', amountMinor: -5 }] })).status).toBe(
      400,
    );
    expect((await patchPackage({ slots: ['8am'] })).status).toBe(400);
  });

  it('TC-36 hiding, duplicating and deleting products', async () => {
    const camel = await editable('sunset-camel-trek');
    expect((await change(camel, { status: 'hidden' })).status).toBe(200);
    expect((await client().get('/catalog/products/sunset-camel-trek')).status).toBe(404);

    const copy = await admin.post(`/admin/catalog/products/${camel.id}/duplicate`);
    expect(copy.status).toBe(201);
    expect(copy.body.status).toBe('hidden');
    expect(copy.body.slug).toBe('sunset-camel-trek-copy');
    expect(copy.body.variants).toHaveLength(camel.variants.length);

    const published = await change(copy.body, {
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
    const desert = categories.body.find((row: { slug: string }) => row.slug === 'desert-safaris');
    expect(
      (await admin.patch(`/admin/catalog/categories/${desert._id}`, { enabled: false })).status,
    ).toBe(200);
    const menu = await client().get('/catalog/categories');
    expect(menu.body.map((row: { slug: string }) => row.slug)).not.toContain('desert-safaris');
    const list = await client().get('/catalog/products?category=desert-safaris');
    expect(list.body.total).toBe(0);
    expect((await client().get('/catalog/products/golden-hour-dune-safari')).status).toBe(404);

    await admin.patch(`/admin/catalog/categories/${desert._id}`, {
      enabled: true,
      name: { en: 'Desert adventures', ar: 'مغامرات الصحراء' },
    });
    const back = await client().get('/catalog/categories');
    expect(back.body.find((row: { slug: string }) => row.slug === 'desert-safaris').name.en).toBe(
      'Desert adventures',
    );
    expect((await client().get('/catalog/products/golden-hour-dune-safari')).status).toBe(200);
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
      sections: { faq: false, gallery: false },
      reviewLinks: { google: 'https://g.page/r/example', tripadvisor: '', getyourguide: '' },
      social: { instagram: 'https://instagram.com/example' },
    });
    expect(saved.status).toBe(200);
    const live = await client().get('/site/settings');
    expect(live.body.contact.whatsapp).toBe('971551234567');
    expect(live.body.announcement.enabled).toBe(false);
    expect(live.body.hero.title.en).toBe('Dubai, your way.');
    expect(live.body.sections).toMatchObject({ faq: false, gallery: false, packages: true });
    expect(live.body.reviewLinks).toEqual({
      google: 'https://g.page/r/example',
      tripadvisor: '',
      getyourguide: '',
    });
    expect(live.body.social.instagram).toBe('https://instagram.com/example');
    expect(live.body.social.tiktok).toBe('');
    expect(
      (await admin.send('PUT', '/admin/site', { reviewLinks: { google: 'javascript:alert(1)' } }))
        .status,
    ).toBe(400);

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

    const quad = await editable('quad-bike-session');
    expect((await change(quad, { imageKey: upload.body.url })).status).toBe(200);
    const detail = await client().get('/catalog/products/quad-bike-session');
    expect(detail.body.imageKey).toBe(upload.body.url);
  });

  it('TC-41 home page photos, lists and wording are edited in the admin', async () => {
    const base = (await admin.get('/admin/site')).body;
    expect(base.home.stats).toEqual([]);
    expect(base.text).toEqual({});

    const home = {
      videos: { hero: 'buggies', trailer: '', cta: 'https://cdn.example.com/camels.mp4' },
      stats: [{ value: 1200, decimals: 0, suffix: '+', label: { en: 'Guests this year', ar: '' } }],
      adventures: {
        skydiving: { hidden: true, image: '', thrill: null, productSlug: '' },
        quad: { hidden: false, image: 'dune-buggy', thrill: 5, productSlug: 'quad-bike-session' },
        'bad key!': { hidden: true },
      },
      customAdventures: [
        {
          id: 'sunset-yoga',
          name: { en: 'Sunset yoga', ar: 'يوغا الغروب' },
          desc: { en: 'Stretch on the dunes.', ar: '' },
          duration: { en: '1 hr', ar: '' },
          image: 'dune-meditation',
          group: 'night',
          family: true,
          thrill: 0,
          productSlug: '',
        },
      ],
      packages: { vip: { hidden: true, image: '', productSlug: '', popular: null } },
      gallery: [
        { image: 'balloon', category: 'sunset', tall: true, alt: { en: 'Balloons', ar: '' } },
      ],
      faq: [{ q: { en: 'Is it fun?', ar: '' }, a: { en: 'Very.', ar: '' } }],
    };
    const text = {
      'landing.faq.title': { en: 'YOUR QUESTIONS', ar: 'أسئلتكم' },
      'landing.adventures.count': { en: '{count} trips', ar: '' },
      'landing.cta.title': { en: '', ar: '' },
    };
    const saved = await admin.send('PUT', '/admin/site', { ...base, home, text });
    expect(saved.status).toBe(200);

    const live = (await client().get('/site/settings')).body;
    expect(live.home.videos.hero).toBe('buggies');
    expect(live.home.stats[0]).toMatchObject({ value: 1200, suffix: '+' });
    expect(Object.keys(live.home.adventures).sort()).toEqual(['quad', 'skydiving']);
    expect(live.home.adventures.quad.thrill).toBe(5);
    expect(live.home.customAdventures[0].name.en).toBe('Sunset yoga');
    expect(live.home.packages.vip.hidden).toBe(true);
    expect(live.home.gallery).toHaveLength(1);
    expect(live.home.faq[0].a.en).toBe('Very.');
    // Empty wording is dropped, so the built-in text shows.
    expect(Object.keys(live.text).sort()).toEqual([
      'landing.adventures.count',
      'landing.faq.title',
    ]);

    const bad = async (patch: object) =>
      (await admin.send('PUT', '/admin/site', { ...base, ...patch })).status;
    expect(await bad({ home: { videos: { hero: 'javascript:alert(1)' } } })).toBe(400);
    expect(await bad({ home: { stats: [{ value: -1, label: { en: 'x', ar: '' } }] } })).toBe(400);
    expect(
      await bad({
        home: { gallery: [{ image: 'x', category: 'space', alt: { en: 'x', ar: '' } }] },
      }),
    ).toBe(400);
    expect(
      await bad({
        home: {
          customAdventures: [
            { name: { en: 'x', ar: '' }, image: 'camel', group: 'sky', thrill: 9 },
          ],
        },
      }),
    ).toBe(400);
    expect(await bad({ text: { '<script>': { en: 'x', ar: '' } } })).toBe(400);
    expect((await client().send('PUT', '/admin/site', { ...base, home })).status).toBe(401);
  });

  it('TC-42 journal articles are written, edited and removed in the admin', async () => {
    expect((await client().get('/admin/posts')).status).toBe(401);
    const article = {
      slug: 'best-time-for-dunes',
      title: { en: 'The best time for the dunes', ar: 'أفضل وقت للكثبان' },
      excerpt: { en: 'Morning or evening?', ar: '' },
      body: { en: 'Evenings are cooler from October.', ar: '' },
      category: { en: 'Planning', ar: '' },
      publishedAt: '2026-12-01',
      relatedProductSlugs: ['classic-evening-safari'],
    };
    const created = await admin.post('/admin/posts', article);
    expect(created.status).toBe(201);
    expect((await admin.post('/admin/posts', article)).status).toBe(400);
    expect((await admin.post('/admin/posts', { ...article, slug: 'Bad Slug' })).status).toBe(400);

    expect((await client().get('/blog/best-time-for-dunes')).body.title.en).toBe(
      'The best time for the dunes',
    );
    const edited = await admin.patch(`/admin/posts/${created.body._id}`, {
      ...article,
      title: { en: 'When to ride the dunes', ar: '' },
    });
    expect(edited.status).toBe(200);
    expect((await client().get('/blog/best-time-for-dunes')).body.title.en).toBe(
      'When to ride the dunes',
    );
    expect(
      (await admin.patch(`/admin/posts/${created.body._id}`, { ...article, publishedAt: 'soon' }))
        .status,
    ).toBe(400);

    expect((await admin.send('DELETE', `/admin/posts/${created.body._id}`)).status).toBe(200);
    expect((await client().get('/blog/best-time-for-dunes')).status).toBe(404);
  });
});
