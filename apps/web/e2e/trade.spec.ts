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
// Figures from the design board that must never be shown as facts.
const FORBIDDEN = ['38', '10 to 15%', '30-day', 'AED 50', 'AED 2,196', 'Sharjah'];

async function consent(page: Page) {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
}

async function fillValid(page: Page) {
  await page.getByRole('radio').first().check({ force: true });
  await page.locator('input[name=company]').fill('Palm Hotel');
  await page.locator('input[name=cityCountry]').fill('Dubai, UAE');
  await page.locator('input[name=licence]').fill('TL-12345');
  await page.locator('input[name=contactName]').fill('Sophie Martin');
  await page.locator('input[name=email]').fill('desk@palm.example');
  await page.locator('input[name=phone]').fill('+971501234567');
  await page.locator('textarea[name=notes]').fill('We have 200 rooms.');
  await page.locator('input[name=agreed]').check();
}

for (const locale of locales) {
  test.describe(`trade ${locale}`, () => {
    test('layout, no overflow, claims flagged, no board figures', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await consent(page);
      await gotoLocale(page, '/trade', locale);
      await expect(page.locator('main h1')).toHaveCount(1);
      await assertHeadingOrder(page);
      await assertNoOverflow(page, `trade ${locale}`);
      await assertTapTargets(page, 'main');
      // Audience cards, benefits, notes: all flagged. Unfilled figures are not rendered.
      expect(await page.locator('main [data-placeholder]').count()).toBeGreaterThanOrEqual(6);
      await expect(page.locator('main dl')).toHaveCount(0);
      await expect(page.locator('main')).not.toContainText('[');
      const form = (await page.locator('main form').boundingBox())!;
      const width = page.viewportSize()!.width;
      // The form keeps the page gutter on both sides (A-07).
      expect(form.x).toBeGreaterThanOrEqual(20);
      expect(form.x + form.width).toBeLessThanOrEqual(width - 20);
      const text = await page.locator('main').innerText();
      for (const forbidden of FORBIDDEN) expect(text, forbidden).not.toContain(forbidden);
      expect(errors).toEqual([]);
    });

    test('partner log in is off: no entry points and the route is a 404', async ({ page }) => {
      await consent(page);
      await gotoLocale(page, '/trade', locale);
      await expect(page.locator('main a[href*="/trade/login"]')).toHaveCount(0);
      const response = await page.goto(`/${locale}/trade/login`);
      expect(response?.status()).toBe(404);
    });

    test('the form: 48px fields at 16px, licence required, empty submit lists every error', async ({
      page,
    }) => {
      let posted = 0;
      await page.route('**/v1/partners/apply', (route) => {
        posted += 1;
        return route.fulfill({ json: { status: 'pending' } });
      });
      await consent(page);
      await gotoLocale(page, '/trade', locale);
      for (const name of ['company', 'licence', 'email', 'phone']) {
        const input = page.locator(`input[name=${name}]`);
        const box = await input.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(48);
        expect(await input.evaluate((el) => getComputedStyle(el).fontSize)).toBe('16px');
      }
      await page.locator('#apply form button[type=submit]').click();
      await expect(page.locator('#apply form [role=alert]')).toHaveCount(8);
      expect(posted).toBe(0);
    });

    test('a valid application posts the API payload with the extras folded into the message', async ({
      page,
    }) => {
      let body: Record<string, string> | null = null;
      let calls = 0;
      await page.route('**/v1/partners/apply', async (route) => {
        calls += 1;
        body = route.request().postDataJSON();
        await new Promise((r) => setTimeout(r, 300));
        await route.fulfill({ json: { status: 'pending' } });
      });
      await consent(page);
      await gotoLocale(page, '/trade', locale);
      await fillValid(page);
      const submit = page.locator('#apply form button[type=submit]');
      await submit.click();
      await submit.click({ force: true, timeout: 500 }).catch(() => undefined);
      await expect(page.getByRole('status')).toBeVisible();
      expect(calls).toBe(1);
      const sent = body as unknown as Record<string, string>;
      expect(Object.keys(sent).sort()).toEqual(
        ['companyName', 'email', 'licenceNo', 'message', 'phone'].sort(),
      );
      expect(sent.companyName).toBe('Palm Hotel');
      expect(sent.licenceNo).toBe('TL-12345');
      expect(sent.message).toContain('We have 200 rooms.');
      expect(sent.message).toContain('Business type: Hotel');
      expect(sent.message).toContain('City and country: Dubai, UAE');
      expect(sent.message).toContain('Contact name: Sophie Martin');
    });

    test('a server error keeps the form and says so', async ({ page }) => {
      await page.route('**/v1/partners/apply', (route) => route.fulfill({ status: 500, json: {} }));
      await consent(page);
      await gotoLocale(page, '/trade', locale);
      await fillValid(page);
      await page.locator('#apply form button[type=submit]').click();
      await expect(page.locator('#apply form [role=alert]')).toHaveCount(1);
      await expect(page.locator('input[name=company]')).toHaveValue('Palm Hotel');
    });
  });
}

// Needs the API (MONGO_MEMORY=true) and `E2E_API=1`: a real application is accepted.
test('@api a real trade application is received', async ({ page }) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  await consent(page);
  await gotoLocale(page, '/trade', 'en');
  await fillValid(page);
  await page.locator('input[name=email]').fill(`trade-${Date.now()}@example.com`);
  await page.locator('#apply form button[type=submit]').click();
  await expect(page.getByRole('status')).toBeVisible();
});
