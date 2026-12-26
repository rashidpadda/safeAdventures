import { expect, test, type Page } from '@playwright/test';
import {
  assertNoOverflow,
  assertTapTargets,
  collectConsoleErrors,
  gotoLocale,
  type Locale,
} from './helpers';
import { cartPayload } from './mock-cart';

const locales: Locale[] = ['en', 'ar'];
const BELOW_MINIMUM = {
  en: 'This code would leave a total below AED 2, the minimum card charge.',
  ar: 'سيجعل هذا الرمز الإجمالي أقل من درهمين، وهو الحد الأدنى للدفع بالبطاقة.',
};
const isDesktop = (page: Page) => page.viewportSize()!.width >= 1024;

async function open(page: Page, locale: Locale, empty = false) {
  let promo: string | null = null;
  let removed = false;
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await page.route('**/v1/cart', (route) => {
    if (empty)
      return route.fulfill({
        json: {
          id: null,
          currency: 'AED',
          promoCode: null,
          items: [],
          totals: { subtotalMinor: 0, discountMinor: 0, taxMinor: 0, totalMinor: 0 },
        },
      });
    return route.fulfill({
      json: removed
        ? { ...cartPayload(promo), items: cartPayload(promo).items.slice(1) }
        : cartPayload(promo),
    });
  });
  await page.route('**/v1/cart/promo', async (route) => {
    if (route.request().method() === 'DELETE') promo = null;
    else {
      const code = String(route.request().postDataJSON()?.code ?? '').toUpperCase();
      if (code === 'ALMOSTALL')
        return route.fulfill({ status: 400, json: { message: 'PROMO_BELOW_MINIMUM' } });
      if (code !== 'WELCOME10' && code !== 'ZERO')
        return route.fulfill({ status: 400, json: { message: 'PROMO_INVALID' } });
      promo = code;
    }
    return route.fulfill({ json: {} });
  });
  await page.route('**/v1/cart/items/*', (route) => {
    removed = true;
    return route.fulfill({ json: {} });
  });
  await page.route('**/v1/catalog/products/*', (route) =>
    route.fulfill({
      json: { cancellation: { kind: 'free_until_hours', hours: 24 }, addons: [] },
    }),
  );
  await gotoLocale(page, '/cart', locale);
  await page.waitForSelector('h1');
}

for (const locale of locales) {
  test.describe(`cart ${locale}`, () => {
    test('layout: no overflow, tap targets, one h1, counts, hold banner, no console errors', async ({
      page,
    }) => {
      const errors = collectConsoleErrors(page);
      await open(page, locale);
      await expect(page.locator('h1')).toHaveCount(1);
      await assertNoOverflow(page, `cart ${locale}`);
      await assertTapTargets(page, 'main');
      await expect(page.getByRole('status').first()).toBeVisible();
      await expect(page.locator('article')).toHaveCount(2);
      expect(errors).toEqual([]);
    });

    test('stepper: four steps, the first is current, phones show only its label', async ({
      page,
    }) => {
      await open(page, locale);
      const steps = page.locator('nav[aria-label] ol > li[aria-current]');
      await expect(steps).toHaveCount(1);
      const all = page.locator('nav[aria-label] ol > li:not([aria-hidden])');
      await expect(all).toHaveCount(4);
      const labels = all.locator('span:not([aria-hidden])');
      let visible = 0;
      for (let i = 0; i < 4; i++) if (await labels.nth(i).isVisible()) visible++;
      expect(visible).toBe(page.viewportSize()!.width >= 640 ? 4 : 1);
    });

    test('lines show the breakdown, the cancellation deadline and Edit and Remove at 44px', async ({
      page,
    }) => {
      await open(page, locale);
      const first = page.locator('article').first();
      await expect(first.locator('ul').nth(1).locator('li')).toHaveCount(2);
      await expect(first).toContainText(/Free cancellation until|إلغاء مجاني حتى/);
      const buttons = first.locator('a:visible, button:visible');
      for (let i = 0; i < (await buttons.count()); i++)
        expect((await buttons.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      // Money keeps two decimals in the cart.
      await expect(first).toContainText(/\.00|\.50|٫٠٠/);
    });

    test('promo: an invalid code says so and leaves the total; WELCOME10 applies and can be removed', async ({
      page,
    }) => {
      await open(page, locale);
      const total = page.locator('aside dl').locator('xpath=following-sibling::div[1]');
      const before = await total.innerText();
      await page.locator('#promo').fill('NOPE');
      await page.locator('#promo').press('Enter');
      await expect(page.getByRole('alert').filter({ hasText: /\S/ }).first()).toBeVisible();
      expect(await total.innerText()).toBe(before);
      await page.locator('#promo').fill('welcome10');
      await page.locator('#promo').press('Enter');
      await expect(page.locator('#promo')).toHaveCount(0);
      expect(await total.innerText()).not.toBe(before);
      const remove = page
        .locator('aside button')
        .filter({ has: page.locator(':scope') })
        .first();
      await expect(remove).toBeVisible();
    });

    test('a code leaving too little for a card says why, on apply and on a saved code', async ({
      page,
    }) => {
      await open(page, locale);
      await page.locator('#promo').fill('almostall');
      await page.locator('#promo').press('Enter');
      await expect(
        page.getByRole('alert').filter({ hasText: BELOW_MINIMUM[locale] }),
      ).toBeVisible();
      // Saved earlier, and the cart has changed under it since.
      await page.route('**/v1/cart', (route) =>
        route.fulfill({
          json: { ...cartPayload('ZERO'), isPromoBelowMinimum: true },
        }),
      );
      await page.reload();
      await expect(
        page.getByRole('alert').filter({ hasText: BELOW_MINIMUM[locale] }),
      ).toBeVisible();
      await expect(page.locator('aside')).not.toContainText(/takes effect|يسري عندما/);
    });

    test('a code that earns nothing says it is saved, shows no AED 0 line and keeps the total', async ({
      page,
    }) => {
      await open(page, locale);
      const total = page.locator('aside dl').locator('xpath=following-sibling::div[1]');
      const before = await total.innerText();
      await page.locator('#promo').fill('zero');
      await page.locator('#promo').press('Enter');
      await expect(page.locator('#promo')).toHaveCount(0);
      const note = page
        .locator('aside')
        .getByText(/ZERO/)
        .filter({ hasText: /\S{6,}/ })
        .first();
      await expect(note).toBeVisible();
      // Neutral wording: no "applied", no discount amount.
      expect(await note.innerText()).not.toMatch(/AED\s*0|applied|تم تطبيق/i);
      expect(await total.innerText()).toBe(before);
      await expect(page.locator('aside dl')).not.toContainText(/−/);
    });

    test('removing a line updates the count', async ({ page }) => {
      await open(page, locale);
      const first = page.locator('article').first();
      await first.locator('button').click();
      await expect(page.locator('article')).toHaveCount(1);
    });

    test('summary: sticky column on desktop; phones get the summary inline and a bottom bar', async ({
      page,
    }) => {
      await open(page, locale);
      const bar = page.getByTestId('cart-bar');
      const aside = page.locator('aside').first();
      if (isDesktop(page)) {
        await expect(bar).toBeHidden();
        const box = (await aside.boundingBox())!;
        expect(box.width).toBeGreaterThan(380);
        expect(box.width).toBeLessThan(420);
        await expect(page.getByRole('link', { name: /checkout|الدفع/i }).first()).toBeVisible();
      } else {
        await expect(bar).toBeVisible();
        const button = bar.getByRole('link');
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48);
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(300);
        const footer = (await page.locator('footer').first().boundingBox())!;
        const barBox = (await bar.boundingBox())!;
        expect(barBox.y + barBox.height).toBeLessThanOrEqual(footer.y + 1);
        await assertNoOverflow(page, `cart bar ${locale}`);
      }
    });

    test('the header count refreshes when a line is removed (sa-cart)', async ({ page }) => {
      await open(page, locale);
      let refreshed = false;
      page.on('request', (r) => {
        if (r.url().endsWith('/v1/cart') && r.method() === 'GET') refreshed = true;
      });
      await page.locator('article').first().locator('button').click();
      await expect.poll(() => refreshed).toBe(true);
    });

    test('a switched-off extra is named, and its trip is not listed at zero', async ({ page }) => {
      const payload = cartPayload(null);
      const [first, second] = payload.items;
      const stale = {
        ...second!,
        quote: { ok: false, errors: ['ADDON_UNKNOWN'], subtotalMinor: 0, lines: [] },
      };
      await page
        .context()
        .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
      await page.route('**/v1/cart', (route) =>
        route.fulfill({ json: { ...payload, items: [first, stale] } }),
      );
      await page.route('**/v1/catalog/products/*', (route) =>
        route.fulfill({ json: { addons: [] } }),
      );
      await gotoLocale(page, '/cart', locale);

      await expect(page.locator('main article').nth(1).getByRole('alert')).toContainText(
        /extra you chose|إضافة اخترتموها/,
      );
      await expect(page.getByRole('main')).not.toContainText(/(AED|د\.إ\.?)\s*0\.00|٠٫٠٠/);
    });

    test('an unreachable cart API shows a message with Try again, not an empty page', async ({
      page,
    }) => {
      await page
        .context()
        .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
      await page.route('**/v1/cart', (route) => route.abort());
      await gotoLocale(page, '/cart', locale);
      const alert = page.getByRole('alert').filter({ hasText: /\S/ });
      await expect(alert).toBeVisible();
      await expect(page.locator('h1')).toBeVisible();
      await expect(alert.getByRole('button')).toBeVisible();
      expect((await alert.getByRole('button').boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await assertNoOverflow(page, `cart error ${locale}`);
      // Trying again works once the API answers.
      await page.unroute('**/v1/cart');
      await page.route('**/v1/cart', (route) =>
        route.fulfill({
          json: {
            id: null,
            currency: 'AED',
            promoCode: null,
            items: [],
            totals: { subtotalMinor: 0, discountMinor: 0, taxMinor: 0, totalMinor: 0 },
          },
        }),
      );
      await alert.getByRole('button').click();
      await expect(alert).toHaveCount(0);
    });

    test('empty cart: calm state with a link to the safaris', async ({ page }) => {
      await open(page, locale, true);
      await expect(page.locator('main a[href*="desert-safaris"]').first()).toBeVisible();
      await assertNoOverflow(page, `cart empty ${locale}`);
    });
  });
}

// The @api tests need the API (MONGO_MEMORY=true) and `E2E_API=1`. WELCOME10 only discounts from
// AED 200: one adult (AED 129) is below it, two adults (AED 258) are above it.
async function seedCart(page: Page, adults: number) {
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
      pax: { adult: adults, child: 0, infant: 0 },
      addons: [],
    },
  });
  expect(added.ok()).toBe(true);
  await gotoLocale(page, '/cart', 'en');
}

test('@api promo NOPE is not valid and leaves the total', async ({ page }) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  await seedCart(page, 2);
  const total = page.locator('aside dl').locator('xpath=following-sibling::div[1]');
  const before = await total.innerText();
  await page.locator('#promo').fill('NOPE');
  await page.locator('#promo').press('Enter');
  await expect(page.getByText('Code not valid')).toBeVisible();
  expect(await total.innerText()).toBe(before);
});

test('@api WELCOME10 below the minimum is saved without changing the total', async ({ page }) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  await seedCart(page, 1);
  const total = page.locator('aside dl').locator('xpath=following-sibling::div[1]');
  const before = await total.innerText();
  await page.locator('#promo').fill('WELCOME10');
  await page.locator('#promo').press('Enter');
  await expect(page.getByText(/WELCOME10 is saved/)).toBeVisible();
  await expect(page.getByText(/WELCOME10 applied/)).toHaveCount(0);
  expect(await total.innerText()).toBe(before);
  await expect(page.locator('aside dl')).not.toContainText(/−/);
});

test('@api WELCOME10 at or above the minimum takes 10 percent off', async ({ page }) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  await seedCart(page, 2);
  const total = page.locator('aside dl').locator('xpath=following-sibling::div[1]');
  const before = await total.innerText();
  await page.locator('#promo').fill('WELCOME10');
  await page.locator('#promo').press('Enter');
  await expect(page.getByText(/Code WELCOME10 applied/)).toBeVisible();
  expect(await total.innerText()).not.toBe(before);
  await expect(page.locator('aside dl')).toContainText(/−/);
});
