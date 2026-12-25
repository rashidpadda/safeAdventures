import { expect, test, type Page } from '@playwright/test';
import {
  assertHeadingOrder,
  assertNoOverflow,
  addToCartViaUi,
  assertTapTargets,
  collectConsoleErrors,
  gotoLocale,
  type Locale,
} from './helpers';

const locales: Locale[] = ['en', 'ar'];
const PRODUCT = '/desert-safaris/classic-evening-safari';
const isDesktop = (page: Page) => page.viewportSize()!.width >= 1024;

async function open(page: Page, locale: Locale, path = PRODUCT, consent = true) {
  if (consent)
    await page
      .context()
      .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await gotoLocale(page, path, locale);
}

for (const locale of locales) {
  test.describe(`product ${locale}`, () => {
    test('no overflow, one h1, heading order, tap targets, no console errors', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await open(page, locale);
      await expect(page.locator('h1')).toBeVisible();
      await assertNoOverflow(page, `product ${locale}`);
      await assertHeadingOrder(page);
      await assertTapTargets(page, 'main');
      expect(errors).toEqual([]);
      expect(await page.locator('html').getAttribute('dir')).toBe(locale === 'ar' ? 'rtl' : 'ltr');
    });

    test('facts row shows pickup, duration, guides and the cancellation of the product policy', async ({
      page,
    }) => {
      await open(page, locale);
      // The facts row is a list (a <dl> with nested wrappers failed axe's definition-list rule).
      const factsRow = page.locator('main ul[class*="order-5"]');
      const facts = factsRow.locator('> li');
      expect(await facts.count()).toBe(4);
      // 24 hours for the classic evening safari, 48 for the private camp: never hard-coded.
      const text24 = await factsRow.innerText();
      expect(text24).toMatch(/24/);
      await open(page, locale, '/desert-safaris/private-majlis-camp');
      const text48 = await page.locator('main ul[class*="order-5"]').innerText();
      expect(text48).toMatch(/48/);
      expect(text48).not.toMatch(/\b24\b/);
    });

    test('tabs: five on desktop, four on phones; clicking one scrolls and marks it current', async ({
      page,
    }) => {
      await open(page, locale);
      const nav = page
        .locator('main nav[aria-label]')
        .filter({ has: page.locator('a[href="#itinerary"]') });
      const visibleNav = nav.locator('visible=true');
      const links = visibleNav.locator('a');
      expect(await links.count()).toBe(isDesktop(page) ? 5 : 4);
      for (let i = 0; i < (await links.count()); i++)
        expect((await links.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await visibleNav.locator('a[href="#itinerary"]').click();
      await expect(visibleNav.locator('a[href="#itinerary"]')).toHaveAttribute(
        'aria-current',
        'true',
      );
      // Smooth scrolling takes a moment: wait for the heading to settle below the sticky bars.
      const top = () =>
        page.locator('#itinerary-title').evaluate((el) => el.getBoundingClientRect().top);
      await expect.poll(top).toBeLessThan(400);
      expect(await top()).toBeGreaterThan(60);
    });

    test('gallery shows one photo (the catalog has one per product) and no lightbox button', async ({
      page,
    }) => {
      await open(page, locale);
      const images = page.locator('main header img:visible');
      expect(await images.count()).toBe(1);
      await expect(page.getByRole('button', { name: /show all photos|عرض كل الصور/i })).toHaveCount(
        0,
      );
    });

    test('Save and the heart share the wishlist and update the header count', async ({ page }) => {
      await open(page, locale);
      const toggle = isDesktop(page)
        ? page.locator('main header button[aria-pressed]:visible').first()
        : page.locator('main button[aria-pressed]:visible').first();
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      expect(await page.evaluate(() => localStorage.getItem('sa_wishlist'))).toContain(
        'classic-evening-safari',
      );
      await page.reload({ waitUntil: 'load' });
      await expect(
        (isDesktop(page)
          ? page.locator('main header button[aria-pressed]:visible')
          : page.locator('main button[aria-pressed]:visible')
        ).first(),
      ).toHaveAttribute('aria-pressed', 'true');
    });

    test('Good to know: first row open, the map row holds a map that fits the screen', async ({
      page,
    }) => {
      await open(page, locale);
      const rows = page.locator('#know details');
      expect(await rows.count()).toBeGreaterThan(4);
      await expect(rows.first()).toHaveAttribute('open', '');
      await rows.nth(2).locator('summary').click();
      const frame = rows.nth(2).locator('iframe');
      await expect(frame).toBeVisible();
      const box = (await frame.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
      for (let i = 0; i < (await rows.count()); i++)
        expect((await rows.nth(i).locator('summary').boundingBox())!.height).toBeGreaterThanOrEqual(
          44,
        );
    });

    test('JSON-LD parses and describes the product', async ({ page }) => {
      await open(page, locale);
      const raw = await page.locator('script[type="application/ld+json"]').first().textContent();
      const data = JSON.parse(raw ?? '{}');
      expect(data['@context']).toBe('https://schema.org');
      expect(data.name).toBeTruthy();
      expect(data.offers['@type']).toBe('Offer');
    });

    test('phones: the sticky bar is visible, sits clear of the footer and the cookie banner', async ({
      page,
    }) => {
      test.skip(isDesktop(page), 'bar is below lg');
      await open(page, locale, PRODUCT, false);
      const bar = page.getByTestId('mobile-book-bar');
      await expect(bar).toBeVisible();
      const banner = page
        .getByRole('region')
        .filter({ has: page.getByRole('button') })
        .last();
      const barBox = (await bar.boundingBox())!;
      const bannerBox = await banner.boundingBox();
      if (bannerBox) expect(barBox.y + barBox.height).toBeLessThanOrEqual(bannerBox.y + 1);
      // At the very bottom the bar ends where the page content ends, above the footer.
      await page.getByRole('button', { name: /accept|موافق/i }).click();
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(300);
      const footer = await page.locator('footer').first().boundingBox();
      const after = (await bar.boundingBox())!;
      expect(after.y + after.height).toBeLessThanOrEqual(footer!.y + 1);
      await expect(bar.getByRole('button')).toBeVisible();
      // The price is fully visible: it ends before the button starts and is not cut off.
      const price = bar.locator('p span').last();
      const priceBox = (await price.boundingBox())!;
      const buttonBox = (await bar.getByRole('button').boundingBox())!;
      const overlap =
        Math.min(priceBox.x + priceBox.width, buttonBox.x + buttonBox.width) -
        Math.max(priceBox.x, buttonBox.x);
      expect(overlap).toBeLessThanOrEqual(0);
      const clipped = await price.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
      expect(clipped).toBe(false);
      expect((await bar.getByRole('button').boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await assertNoOverflow(page, `product bar ${locale}`);
    });

    test('phones: the sheet opens from the bar, hides the bar, closes on Escape', async ({
      page,
    }) => {
      test.skip(isDesktop(page), 'sheet is below lg');
      await open(page, locale);
      const bar = page.getByTestId('mobile-book-bar');
      await bar.getByRole('button').click();
      const sheet = page.getByRole('dialog');
      await expect(sheet).toBeVisible();
      await expect(bar).toBeHidden();
      await assertNoOverflow(page, `product sheet ${locale}`);
      const box = (await sheet.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
      await expect(bar).toBeVisible();
    });

    test('desktop: the booking card sits in the end column and the bar is hidden', async ({
      page,
    }) => {
      test.skip(!isDesktop(page), 'card is desktop only');
      await open(page, locale);
      await expect(page.getByTestId('mobile-book-bar')).toBeHidden();
      const card = page.locator('main aside, main form, main [class*="ring-line"]').first();
      await expect(card).toBeVisible();
    });

    test('related safaris: simple cards, three from md and two on phones', async ({ page }) => {
      await open(page, locale);
      const items = page.locator('#related li:visible');
      const width = page.viewportSize()!.width;
      expect(await items.count()).toBe(width >= 768 ? 3 : 2);
      await assertNoOverflow(page, `related ${locale}`);
    });
  });
}

// The @api tests need the API (MONGO_MEMORY=true) and `E2E_API=1`.
for (const locale of locales) {
  test(`@api ${locale} sheet: add to cart shows the added sheet and the cart count goes up`, async ({
    page,
  }) => {
    test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
    await open(page, locale);
    await addToCartViaUi(page);
    const added = page
      .getByRole('dialog')
      .filter({ has: page.getByRole('link', { name: /checkout|الدفع/i }) });
    await expect(added).toBeVisible();
    // The header cart badge shows at least one item (Latin or Arabic digits).
    await expect(
      page
        .locator('header')
        .getByText(/^[1-9١-٩]$/)
        .first(),
    ).toBeVisible();
  });

  test(`@api ${locale} several times and none chosen: Add to cart asks for a time and sends nothing`, async ({
    page,
  }) => {
    test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
    await open(page, locale, '/desert-safaris/red-dune-buggy-session');
    const phone = page.viewportSize()!.width < 1024;
    if (phone) await page.getByTestId('mobile-book-bar').getByRole('button').click();
    const scope = phone ? page.getByRole('dialog') : page.locator('main');
    if (phone) await scope.locator('button[aria-pressed]').last().click();
    else
      await scope
        .locator('input[type=date]')
        .first()
        .fill(new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10));
    const slots = scope.locator('input[type=radio][name$="-slot"]');
    await expect(slots.first()).toBeAttached();
    expect(await slots.count()).toBeGreaterThan(1);
    await expect(scope.locator('input[type=radio][name$="-slot"]:checked')).toHaveCount(0);
    let posted = false;
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().includes('/v1/cart/items')) posted = true;
    });
    await scope
      .getByRole('button', { name: /add to cart|أضف إلى السلة/i })
      .first()
      .click();
    await expect(scope.getByRole('alert').filter({ hasText: /\S/ }).first()).toBeVisible();
    await expect(scope.locator('[role=radiogroup][aria-invalid=true]')).toHaveCount(1);
    await expect(slots.first()).toBeFocused();
    expect(posted).toBe(false);
  });

  test(`@api ${locale} a validation error never says sold out`, async ({ page }) => {
    test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
    await open(page, locale);
    await page.route('**/v1/cart/items', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 400, json: { statusCode: 400, message: ['slot must match'] } })
        : route.continue(),
    );
    await addToCartViaUi(page);
    const phone = page.viewportSize()!.width < 1024;
    const scope = phone ? page.getByRole('dialog') : page.locator('main');
    const alert = scope.getByRole('alert').filter({ hasText: /\S/ }).first();
    await expect(alert).toBeVisible();
    await expect(alert).not.toContainText(/sold out|نفدت|مباع/i);
  });
}
