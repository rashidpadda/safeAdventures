import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, assertTapTargets, collectConsoleErrors, type Locale } from './helpers';

const locales: Locale[] = ['en', 'ar'];
const EMAIL = 'sophie.martin@example.com';

function item(
  id: string,
  slug: string,
  title: string,
  adults: number,
  child: number,
  time: string,
) {
  return {
    id,
    title: { en: title, ar: `${title} (ar)` },
    variantName: { en: 'Shared 4x4 seat', ar: 'مقعد مشترك' },
    date: '2027-01-09',
    slot: time,
    pax: { adult: adults, child, infant: 0 },
    imageKey: 'dune-bashing',
    productSlug: slug,
    categorySlug: 'desert-safaris',
    lineTotalMinor: 12900 * adults,
    cancellation: { kind: 'free_until_hours', hours: 24 },
  };
}

function order(patch: Record<string, unknown> = {}) {
  return {
    status: 'confirmed',
    reference: 'SA-48217',
    email: EMAIL,
    paymentMode: 'online',
    contact: { name: 'Sophie Martin', email: EMAIL, phone: '+447700900418' },
    pickup: 'JW Marriott Marquis, Business Bay',
    items: [
      item('i1', 'classic-evening-safari', 'Evening Safari', 2, 1, '14:30'),
      item('i2', 'private-majlis-camp', 'Camp Evening', 2, 0, '15:00'),
    ],
    totals: { subtotalMinor: 61500, discountMinor: 5000, taxMinor: 2695, totalMinor: 56500 },
    vouchers: [
      { code: 'V1', qrData: 'SAV|SA-48217|V1' },
      { code: 'V2', qrData: 'SAV|SA-48217|V2' },
    ],
    ...patch,
  };
}

async function open(page: Page, locale: Locale, payload: unknown | null, email = EMAIL) {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await page.route('**/v1/orders/lookup**', (route) =>
    payload
      ? route.fulfill({ json: payload })
      : route.fulfill({ status: 404, json: { message: 'Booking not found' } }),
  );
  await page.route('**/v1/catalog/products**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/products'))
      return route.fulfill({
        json: {
          items: [
            'classic-evening-safari',
            'private-majlis-camp',
            'red-dune-buggy-session',
            'sunset-camel-trek',
            'dune-quad-ride',
            'sandboard-fun',
          ].map((slug, i) => ({
            id: slug,
            slug,
            title: { en: `Safari ${i}`, ar: `رحلة ${i}` },
            categorySlug: 'desert-safaris',
            durationMinutes: 240,
            fromPriceMinor: 12900,
            ratingAvg: 4.8,
            ratingCount: 12,
            imageKey: 'dune-bashing',
          })),
        },
      });
    return route.fulfill({
      json: {
        whatToBring: [
          { en: 'Closed shoes', ar: 'حذاء مغلق' },
          { en: 'Sunglasses', ar: 'نظارات' },
        ],
      },
    });
  });
  await page.goto(`/${locale}/orders/SA-48217?email=${encodeURIComponent(email)}`, {
    waitUntil: 'load',
  });
  await page.locator('main h1, main [role=alert]').first().waitFor();
}

for (const locale of locales) {
  test.describe(`confirmation ${locale}`, () => {
    test('a paid two-trip order: layout, stepper at step 4, hero, reference, no overflow', async ({
      page,
    }) => {
      const errors = collectConsoleErrors(page);
      await open(page, locale, order());
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('nav ol > li[aria-current="step"] span').first()).toHaveText('4');
      await expect(page.locator('nav ol > li:not([aria-hidden]) svg')).toHaveCount(3);
      await expect(page.getByText('SA-48217').first()).toBeVisible();
      await expect(page.locator('#order-trips-title')).toBeVisible();
      await expect(
        page.locator('section[aria-labelledby="order-trips-title"] > ul > li'),
      ).toHaveCount(2);
      await assertNoOverflow(page, `confirmation ${locale}`);
      await assertTapTargets(page, 'main');
      expect(errors).toEqual([]);
      expect(await page.locator('html').getAttribute('dir')).toBe(locale === 'ar' ? 'rtl' : 'ltr');
    });

    test('paid online shows Paid and VAT, never a card line; the voucher email is not claimed', async ({
      page,
    }) => {
      await open(page, locale, order());
      const body = await page.locator('main').innerText();
      expect(body).toMatch(/Paid|المدفوع/);
      expect(body).not.toMatch(/Visa|Mastercard|••••|\*\*\*\*/);
      expect(body).not.toMatch(/We sent the voucher|أرسلنا القسيمة/);
      expect(body).not.toMatch(/tax invoice|فاتورة ضريبية/i);
      expect(body).not.toMatch(/driver messages|يراسلك السائق/i);
    });

    test('a booking that cost nothing never claims a payment', async ({ page }) => {
      const free = { subtotalMinor: 61500, discountMinor: 61500, taxMinor: 0, totalMinor: 0 };
      await open(page, locale, order({ totals: free }));
      await expect(page.locator('main')).toContainText(/nothing to pay|لا يوجد ما تدفعه/i);
      const body = await page.locator('main').innerText();
      expect(body).not.toMatch(/Payment received|تم استلام الدفع/);
    });

    test('an unpaid pay-on-the-day order never says Paid or Payment received', async ({ page }) => {
      await open(
        page,
        locale,
        order({
          paymentMode: 'pay_on_arrival',
          totals: { subtotalMinor: 12900, discountMinor: 0, taxMinor: 614, totalMinor: 12900 },
        }),
      );
      const body = await page.locator('main').innerText();
      expect(body).not.toMatch(/\bPaid\b|Payment received|المدفوع|تم استلام الدفع/);
      expect(body).toMatch(/pay when you are picked up|ادفع عند الاستلام/i);
      expect(body).not.toMatch(/30 days|cash or card/i);
    });

    test('a pending order says it is waiting and offers no Paid', async ({ page }) => {
      await open(page, locale, order({ status: 'pending_payment' }));
      await expect(page.locator('h1')).toContainText(/Waiting for payment|بانتظار الدفع/);
      expect(await page.locator('main').innerText()).not.toMatch(/\bPaid\b|المدفوع/);
    });

    test('a pending order is not shown as booked: no step 4, no pickup actions, a way back', async ({
      page,
    }) => {
      await open(page, locale, order({ status: 'pending_payment' }));
      await expect(page.locator('nav ol > li[aria-current="step"] span').first()).toHaveText('3');
      await expect(page.getByRole('button', { name: /add to calendar|إلى التقويم/i })).toHaveCount(
        0,
      );
      await expect(
        page.getByRole('button', { name: /share with your group|شارك مع مجموعتك/i }),
      ).toHaveCount(0);
      await expect(page.locator('a[href*="/v1/vouchers/"]')).toHaveCount(0);
      await expect(page.locator('[data-qr]')).toHaveCount(0);
      await expect(page.locator('main a[href*="/checkout"]').first()).toBeVisible();
      expect(await page.locator('main').innerText()).not.toMatch(/Show this QR|أظهر رمز QR/);
    });

    test('a confirmed order without vouchers does not promise a download', async ({ page }) => {
      await open(page, locale, order({ vouchers: [] }));
      const body = await page.locator('main').innerText();
      expect(body).not.toMatch(/ready to download|جاهزة للتنزيل|Download it above|نزّلها من الأعلى/);
      await expect(page.locator('a[href*="/v1/vouchers/"]')).toHaveCount(0);
    });

    test('a wrong email shows a friendly message, not an error page', async ({ page }) => {
      await open(page, locale, null, 'wrong@example.com');
      const alert = page.getByRole('alert').filter({ hasText: /\S/ });
      await expect(alert.first()).toBeVisible();
      // The page keeps one h1 even when the booking is not found.
      await expect(page.locator('main h1')).toHaveCount(1);
      expect(await page.locator('main').innerText()).not.toMatch(/stack|TypeError|Error:/);
      await assertNoOverflow(page, `confirmation missing ${locale}`);
    });

    test('the booking QR is drawn from the voucher text and is labelled', async ({ page }) => {
      await open(page, locale, order());
      const qr = page.locator('[data-qr="ready"]');
      await expect(qr).toBeVisible();
      await expect(qr.locator('svg')).toHaveCount(1);
      expect(await qr.locator('svg path').count()).toBeGreaterThan(0);
      await expect(qr).toHaveAttribute('aria-label', /Booking QR code|رمز QR/);
      const box = (await qr.boundingBox())!;
      expect(box.width).toBeGreaterThan(100);
      // The offline promise is not made.
      expect(await page.locator('main').innerText()).not.toMatch(/offline|printout|دون إنترنت/i);
    });

    test('copy reference works and is at least 44px', async ({ page, context }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await open(page, locale, order());
      const copy = page.getByRole('button', {
        name: /copy the booking reference|نسخ الرقم المرجعي/i,
      });
      expect((await copy.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await copy.click();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('SA-48217');
    });

    test('add to calendar downloads a valid .ics with one event per trip', async ({ page }) => {
      await open(page, locale, order());
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: /add to calendar|إلى التقويم/i }).click(),
      ]);
      expect(download.suggestedFilename()).toBe('SA-48217.ics');
      const ics = readFileSync((await download.path())!, 'utf8');
      expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true);
      expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
      expect(ics).toContain('DTSTART;TZID=Asia/Dubai:20270109T143000');
      expect(ics).toContain('DTSTART;TZID=Asia/Dubai:20270109T150000');
    });

    test('voucher links point at the PDF endpoint with the reference and email', async ({
      page,
    }) => {
      await open(page, locale, order());
      const links = page.locator('a[href*="/v1/vouchers/"]');
      await expect(links).toHaveCount(2);
      const href = (await links.first().getAttribute('href'))!;
      expect(href).toContain('/v1/vouchers/V1/pdf');
      expect(href).toContain('reference=SA-48217');
      expect(href).toContain(`email=${encodeURIComponent(EMAIL)}`);
      for (let i = 0; i < 2; i++)
        expect((await links.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    });

    test('share falls back to copying the booking summary without the email', async ({
      page,
      context,
    }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      });
      await open(page, locale, order());
      await page.getByRole('button', { name: /share with your group|شارك مع مجموعتك/i }).click();
      const text = await page.evaluate(() => navigator.clipboard.readText());
      expect(text).toContain('SA-48217');
      expect(text).not.toContain('@');
    });

    test('cross-sell: three cards from md, hidden on phones, not the booked products', async ({
      page,
    }) => {
      await open(page, locale, order());
      const section = page.locator('#cross-title').locator('xpath=ancestor::section');
      if (page.viewportSize()!.width >= 768) {
        await expect(section.locator('article')).toHaveCount(3);
        await expect(section).not.toContainText(/classic evening|Camp Evening/i);
      } else {
        await expect(section).toBeHidden();
      }
      await assertNoOverflow(page, `confirmation cross ${locale}`);
    });

    test('phones stack the trips as label-value pairs; wider screens use rows', async ({
      page,
    }) => {
      await open(page, locale, order());
      const width = page.viewportSize()!.width;
      const first = page.locator('section[aria-labelledby="order-trips-title"] > ul > li').first();
      if (width < 768) await expect(first.locator('dl')).toBeVisible();
      else await expect(first.locator('dl')).toBeHidden();
    });

    test('desktop puts the dark change card in the end column', async ({ page }) => {
      test.skip(page.viewportSize()!.width < 1024, 'two columns from lg');
      await open(page, locale, order());
      const trips = (await page.locator('#order-trips-title').boundingBox())!;
      const change = (await page
        .getByRole('link', { name: /manage booking|إدارة الحجز/i })
        .boundingBox())!;
      // The end column is on the right in English and on the left in Arabic.
      if (locale === 'ar') expect(change.x).toBeLessThan(trips.x - 400);
      else expect(change.x).toBeGreaterThan(trips.x + 400);
    });
  });
}

// Needs the API (MONGO_MEMORY=true) and `E2E_API=1`: a real dev-adapter order.
test('@api the booked order opens with its reference, trips and a voucher PDF', async ({
  page,
}) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  const api = page.context().request;
  const detail = await (await api.get('/v1/catalog/products/classic-evening-safari')).json();
  const variant = detail.variants[0];
  const added = await api.post('/v1/cart/items', {
    data: {
      productId: detail.id,
      variantId: variant.id,
      date: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10),
      slot: variant.slots[0],
      pax: { adult: 1, child: 0, infant: 0 },
      addons: [],
    },
  });
  expect(added.ok()).toBe(true);
  const start = await api.post('/v1/checkout/start', {
    data: {
      contact: { name: 'Sophie Martin', email: EMAIL, phone: '+971501234567' },
      lead: { firstName: 'Sophie', lastName: 'Martin' },
      otherTravellers: [],
    },
  });
  expect(start.ok()).toBe(true);
  const body = await start.json();
  if (body.payment?.provider === 'dev')
    await api.post('/v1/payments/dev/confirm', { data: { paymentId: body.payment.id } });
  const reference = body.reference ?? (await (await api.get('/v1/cart')).json()).reference;
  await page.goto(`/en/orders/${reference}?email=${encodeURIComponent(EMAIL)}`);
  await expect(page.getByText(reference).first()).toBeVisible();
  const pdf = page.locator('a[href*="/v1/vouchers/"]').first();
  const response = await api.get((await pdf.getAttribute('href'))!);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/pdf');
});
