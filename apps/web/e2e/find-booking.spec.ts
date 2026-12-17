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
