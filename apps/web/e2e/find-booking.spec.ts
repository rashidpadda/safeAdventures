import { expect, test, type Page } from '@playwright/test';
import {
  assertHeadingOrder,
  assertNoOverflow,
  assertTapTargets,
  collectConsoleErrors,
  gotoLocale,
  type Locale,
} from './helpers';

const locales: Locale[] = ['en', 'ar'];

async function consent(page: Page) {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
}

for (const locale of locales) {
  test.describe(`find booking ${locale}`, () => {
    test('layout and no overflow', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await consent(page);
      await gotoLocale(page, '/find-booking', locale);
      await expect(page.locator('h1')).toHaveCount(1);
      await assertHeadingOrder(page);
      await assertNoOverflow(page, `find-booking ${locale}`);
      await assertTapTargets(page, 'main');
      expect(errors).toEqual([]);
    });

    test('reference is upper-cased and empty fields show inline errors', async ({ page }) => {
      let lookups = 0;
      await page.route('**/v1/orders/lookup**', (route) => {
        lookups += 1;
        return route.fulfill({ status: 404, json: {} });
      });
      await consent(page);
      await gotoLocale(page, '/find-booking', locale);
      await page.locator('input[name=reference]').fill('sa-48217');
      await expect(page.locator('input[name=reference]')).toHaveValue('SA-48217');
      await page.locator('input[name=email]').fill('not-an-email');
      await page.locator('form button[type=submit]').click();
      await expect(page.locator('form [role=alert]')).toHaveCount(1);
      expect(lookups).toBe(0);
    });

    test('unknown booking stays on the page with a friendly message', async ({ page }) => {
      await page.route('**/v1/orders/lookup**', (route) =>
        route.fulfill({ status: 404, json: { message: 'Booking not found' } }),
      );
      await consent(page);
      await gotoLocale(page, '/find-booking', locale);
      await page.locator('input[name=reference]').fill('SA-00000');
      await page.locator('input[name=email]').fill('nobody@example.com');
      await page.locator('form button[type=submit]').click();
      await expect(page.locator('form [role=alert]')).toBeVisible();
      await expect(page).toHaveURL(/find-booking/);
    });

    test('a found booking opens its order page', async ({ page }) => {
      await page.route('**/v1/orders/lookup**', (route) => route.fulfill({ json: {} }));
      await consent(page);
      await gotoLocale(page, '/find-booking', locale);
      await page.locator('input[name=reference]').fill('SA-48217');
      await page.locator('input[name=email]').fill('sophie@example.com');
      await page.locator('form button[type=submit]').click();
      await expect(page).toHaveURL(/\/orders\/SA-48217/);
    });
  });
}

// Needs the API (MONGO_MEMORY=true) and `E2E_API=1`: books through the real checkout, then finds
// that order again by reference and email, and checks that a wrong email is not accepted.
test('@api a real booking is found by its reference and email', async ({ page }) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  await consent(page);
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
  const email = `find-${Date.now()}@example.com`;
  await gotoLocale(page, '/checkout', 'en');
  await page.locator('#checkout-name').fill('Sophie Martin');
  await page.locator('#checkout-email').fill(email);
  await page.locator('#checkout-phone').fill('050 123 4567');
  await page.locator('#checkout-terms').check();
  await page
    .locator('form button[type=submit]:visible, [data-testid=checkout-bar] button')
    .first()
    .click();
  await expect(page).toHaveURL(/\/orders\/(SA-[A-Z0-9-]+)/);
  const reference = /\/orders\/([^/?]+)/.exec(page.url())![1];

  // A visitor with no cart or session finds the order from the form alone.
  await page.context().clearCookies();
  await consent(page);
  await gotoLocale(page, '/find-booking', 'en');
  await page.locator('input[name=reference]').fill(reference.toLowerCase());
  await page.locator('input[name=email]').fill('someone-else@example.com');
  await page.locator('form button[type=submit]').click();
  await expect(page.locator('form [role=alert]')).toBeVisible();
  await expect(page).toHaveURL(/find-booking/);

  await page.locator('input[name=email]').fill(email);
  await page.locator('form button[type=submit]').click();
  await expect(page).toHaveURL(new RegExp(`/orders/${reference}`));
  await expect(page.getByText(reference).first()).toBeVisible();
});
