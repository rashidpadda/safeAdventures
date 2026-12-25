import { expect, test } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from './helpers';

/**
 * Owner decision (docs/UI_AUDIT.md B-01): an element whose value is still a bracket token such as
 * [TRN] is not rendered. This holds until the owner supplies the value.
 */
const TOKEN = /\[[A-Z][A-Z .]*\]/;
const PAGES = [
  '/',
  '/desert-safaris',
  '/desert-safaris/classic-evening-safari',
  '/why-us/safety',
  '/why-us/culture',
  '/trade',
  '/contact',
];

for (const locale of ['en', 'ar'] as const) {
  for (const path of PAGES) {
    test(`${locale} ${path}: no placeholder token is shown or hidden in the page`, async ({
      page,
    }) => {
      await gotoLocale(page, path, locale);
      await expect(page.locator('main h1').first()).toBeVisible();
      // textContent, not innerText: tokens in markup hidden at this width count too.
      const text = await page.locator('body').evaluate((body) => {
        const copy = body.cloneNode(true) as HTMLElement;
        copy.querySelectorAll('script, style, template').forEach((node) => node.remove());
        return copy.textContent ?? '';
      });
      expect(text.match(TOKEN)?.[0] ?? null).toBeNull();
      await assertNoOverflow(page, `${path} ${locale}`);
    });
  }
}
