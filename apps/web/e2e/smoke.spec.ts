import { expect, test } from '@playwright/test';
import {
  addToCartViaUi,
  assertNoOverflow,
  collectConsoleErrors,
  gotoLocale,
  type Locale,
} from './helpers';

const routes = [
  '/',
  '/desert-safaris/classic-evening-safari',
  '/cart',
  '/checkout',
  '/find-booking',
  '/contact',
  '/login',
];
const locales: Locale[] = ['en', 'ar'];

for (const locale of locales) {
  for (const route of routes) {
    test(`${locale}${route} loads without overflow or console errors`, async ({ page }) => {
      const errors = collectConsoleErrors(page);
      const response = await gotoLocale(page, route, locale);
      expect(response?.status()).toBeLessThan(400);
      await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
      await assertNoOverflow(page, `${locale}${route}`);
      expect(errors, 'console errors / failed requests').toEqual([]);
    });
  }
}

// Needs the API (MONGO_MEMORY=true) and `E2E_API=1`.
test('@api funnel: home to product to cart to checkout (dev adapter)', async ({ page }) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await gotoLocale(page, '/desert-safaris/classic-evening-safari');
  await addToCartViaUi(page);
  // The Added to your cart sheet offers the way on to checkout.
  const sheet = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('link', { name: /checkout/i }) });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('link', { name: /checkout/i }).click();
  await expect(page).toHaveURL(/\/checkout/);
});
