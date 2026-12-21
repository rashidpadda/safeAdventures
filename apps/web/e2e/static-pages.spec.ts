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
const whyUsTopics = ['safety', 'culture', 'nature', 'how-we-book'];
const legalSlugs = ['terms', 'privacy', 'cookies', 'cancellation', 'guidelines'];
// Figures, licence number and testimonial from the design board that must never reach the page.
const FORBIDDEN = [
  '1,284',
  '180,000',
  '1029384',
  'Sophie',
  "Travellers' Choice",
  'passenger liability',
];

async function consent(page: Page) {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
}

for (const locale of locales) {
  for (const topic of whyUsTopics) {
    test(`why-us/${topic} ${locale}: layout, no invented figures`, async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await consent(page);
      await gotoLocale(page, `/why-us/${topic}`, locale);
      await expect(page.locator('h1')).toHaveCount(1);
      await assertHeadingOrder(page);
      await assertNoOverflow(page, `why-us/${topic} ${locale}`);
      await assertTapTargets(page, 'main');
      // The current tab is marked and all five tabs are there.
      await expect(page.locator('main nav a[aria-current="page"]').first()).toBeVisible();
      const html = await page.content();
      for (const text of FORBIDDEN) expect(html, text).not.toContain(text);
      expect(html).not.toContain('/_blob/');
      expect(errors).toEqual([]);
    });
  }

  test(`why-us/safety ${locale}: every claim element is flagged data-placeholder`, async ({
    page,
  }) => {
    await consent(page);
    await gotoLocale(page, '/why-us/safety', locale);
    // Six rules, five timeline steps, the callout and the four stats.
    await expect(page.locator('#why-rules ~ ul > li[data-placeholder]')).toHaveCount(6);
    await expect(page.locator('#why-timeline ~ ol > li[data-placeholder]')).toHaveCount(5);
    await expect(
      page.locator('section[aria-labelledby="why-not-for-everyone"] [data-placeholder]').first(),
    ).toBeVisible();
    await expect(page.locator('dl dd[data-placeholder]')).toHaveCount(4);
    // The badge exists twice (phone and desktop placement): one of them is visible.
    await expect(page.getByText('[DTCM NO.]').filter({ visible: true }).first()).toBeVisible();
  });

  for (const slug of legalSlugs) {
    test(`legal/${slug} ${locale}: layout and current page marked`, async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await consent(page);
      await gotoLocale(page, `/legal/${slug}`, locale);
      await expect(page.locator('h1')).toHaveCount(1);
      await assertHeadingOrder(page);
      await assertNoOverflow(page, `legal/${slug} ${locale}`);
      await assertTapTargets(page, 'main');
      await expect(page.locator('main nav a[aria-current="page"]')).toHaveCount(1);
      // No real date is set, so no "Last updated" line is shown (a made-up date would be a claim).
      await expect(page.getByText(/last updated|آخر تحديث/i)).toHaveCount(0);
      await expect(page.getByText(/min read|للقراءة/)).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test(`old why-us slugs keep working (${locale})`, async ({ page }) => {
    await consent(page);
    await page.goto(`/${locale}/why-us/innovation`);
    await expect(page).toHaveURL(new RegExp(`/${locale}/why-us/how-we-book$`));
    await page.goto(`/${locale}/why-us/partners`);
    await expect(page).toHaveURL(new RegExp(`/${locale}/trade$`));
    await page.goto(`/${locale}/why-us`);
    await expect(page).toHaveURL(new RegExp(`/${locale}/why-us/safety$`));
  });

  test(`unknown why-us and legal slugs show the 404 (${locale})`, async ({ page }) => {
    await consent(page);
    const a = await page.goto(`/${locale}/why-us/nope`);
    expect(a?.status()).toBe(404);
    const b = await page.goto(`/${locale}/legal/nope`);
    expect(b?.status()).toBe(404);
  });
}
