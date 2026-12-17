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
  test.describe(`contact page ${locale}`, () => {
    test('layout, links and no overflow', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await consent(page);
      await gotoLocale(page, '/contact', locale);
      await expect(page.locator('h1')).toHaveCount(1);
      await assertHeadingOrder(page);
      await assertNoOverflow(page, `contact ${locale}`);
      await assertTapTargets(page, 'main');
      // One WhatsApp link, a tel: and a mailto: are always reachable.
      await expect(page.locator('a[href^="https://wa.me"]').first()).toBeAttached();
      await expect(page.locator('a[href^="tel:"]').first()).toBeAttached();
      await expect(page.locator('a[href^="mailto:"]').first()).toBeAttached();
      expect(errors).toEqual([]);
    });

    test('empty submit shows inline errors and sends nothing', async ({ page }) => {
      let posted = 0;
      await page.route('**/v1/contact', (route) => {
        posted += 1;
        return route.fulfill({ json: { ok: true } });
      });
      await consent(page);
      await gotoLocale(page, '/contact', locale);
      await page.locator('form button[type=submit]').click();
      await expect(page.locator('form [role=alert]')).toHaveCount(3);
      expect(posted).toBe(0);
    });

    test('valid submit sends labelled lines and phone, then confirms', async ({ page }) => {
      let body: Record<string, unknown> | null = null;
      await page.route('**/v1/contact', (route) => {
        body = route.request().postDataJSON();
        return route.fulfill({ json: { ok: true } });
      });
      await consent(page);
      await gotoLocale(page, '/contact', locale);
      await page.locator('input[name=name]').fill('Sophie Martin');
      await page.locator('input[name=email]').fill('sophie@example.com');
      await page.locator('input[name=phone]').fill('+447700900418');
      await page.locator('input[name=safariDate]').fill('2027-01-09');
      await page.locator('textarea[name=message]').fill('Can we add two children to our trip?');
      await page.locator('input[name=whatsapp]').check();
      await page.locator('form button[type=submit]').click();
      await expect(page.getByRole('status')).toBeVisible();
      const sent = body as unknown as { kind: string; phone: string; message: string };
      expect(sent.kind).toBe('contact');
      expect(sent.phone).toBe('+447700900418');
      expect(sent.message).toContain('Can we add two children');
      expect(sent.message).toContain('Topic: New booking');
      expect(sent.message).toContain('Safari date: 2027-01-09');
      expect(sent.message).toContain('Reply on WhatsApp: yes');
    });

    test('a server error keeps the form and says so', async ({ page }) => {
      await page.route('**/v1/contact', (route) => route.fulfill({ status: 500, json: {} }));
      await consent(page);
      await gotoLocale(page, '/contact', locale);
      await page.locator('input[name=name]').fill('Sophie Martin');
      await page.locator('input[name=email]').fill('sophie@example.com');
      await page.locator('textarea[name=message]').fill('Hello, a question about pickup.');
      await page.locator('form button[type=submit]').click();
      await expect(page.locator('main [role=alert]')).toBeVisible();
      await expect(page.locator('input[name=name]')).toHaveValue('Sophie Martin');
    });

    test('a filled honeypot sends nothing', async ({ page }) => {
      let posted = 0;
      await page.route('**/v1/contact', (route) => {
        posted += 1;
        return route.fulfill({ json: { ok: true } });
      });
      await consent(page);
      await gotoLocale(page, '/contact', locale);
      await page.locator('input[name=name]').fill('Bot Name');
      await page.locator('input[name=email]').fill('bot@example.com');
      await page.locator('textarea[name=message]').fill('Buy cheap things now please.');
      await page.locator('input[name=website]').evaluate((el: HTMLInputElement) => {
        el.value = 'x';
      });
      await page.locator('form button[type=submit]').click();
      await expect(page.getByRole('status')).toBeVisible();
      expect(posted).toBe(0);
    });
  });
}
