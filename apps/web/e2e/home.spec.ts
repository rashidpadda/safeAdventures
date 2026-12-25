import { expect, test } from '@playwright/test';
import {
  assertHeadingOrder,
  assertNoOverflow,
  assertTapTargets,
  gotoLocale,
  type Locale,
} from './helpers';

const locales: Locale[] = ['en', 'ar'];

for (const locale of locales) {
  test.describe(locale, () => {
    test('no overflow, one h1, heading order, tap targets', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      await assertNoOverflow(page, `home ${locale}`);
      await assertHeadingOrder(page);
      await assertTapTargets(page, 'main');
    });

    test('overflow stays zero over time (no auto-rotating content)', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      for (let i = 0; i < 4; i++) {
        await assertNoOverflow(page, `home ${locale} t${i}`);
        await page.waitForTimeout(700);
      }
    });

    test('hero tabs are 44px+ and change both the card and the pager', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      const tabs = page.getByRole('tab');
      expect(await tabs.count()).toBe(6);
      for (let i = 0; i < 6; i++)
        expect((await tabs.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const card = page.locator('#hero-card');
      const pager = card.locator('p[dir=ltr][aria-live=polite]');
      await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
      await expect(pager).toHaveText('01 / 06');
      const first = await card.locator('h2').innerText();
      await tabs.nth(3).scrollIntoViewIfNeeded();
      await tabs.nth(3).click();
      await expect(tabs.nth(3)).toHaveAttribute('aria-selected', 'true');
      await expect(tabs.first()).toHaveAttribute('aria-selected', 'false');
      const second = await card.locator('h2').innerText();
      expect(second).not.toBe(first);
      if (page.viewportSize()!.width >= 640) await expect(pager).toHaveText('04 / 06');
    });

    test('hero tabs follow the ARIA pattern: roving tabindex, arrows, Home and End', async ({
      page,
    }) => {
      await gotoLocale(page, '/', locale);
      const tabs = page.getByRole('tab');
      const next = locale === 'ar' ? 'ArrowLeft' : 'ArrowRight';
      const prev = locale === 'ar' ? 'ArrowRight' : 'ArrowLeft';
      await expect(tabs.first()).toHaveAttribute('tabindex', '0');
      for (let i = 1; i < 6; i++) await expect(tabs.nth(i)).toHaveAttribute('tabindex', '-1');
      await tabs.first().focus();
      await page.keyboard.press(next);
      await expect(tabs.nth(1)).toBeFocused();
      await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
      await expect(tabs.nth(1)).toHaveAttribute('tabindex', '0');
      await expect(tabs.first()).toHaveAttribute('tabindex', '-1');
      await page.keyboard.press(prev);
      await expect(tabs.first()).toBeFocused();
      await page.keyboard.press('End');
      await expect(tabs.nth(5)).toBeFocused();
      await expect(tabs.nth(5)).toHaveAttribute('aria-selected', 'true');
      await page.keyboard.press('Home');
      await expect(tabs.first()).toBeFocused();
      await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
    });

    test('hero tab row scrolls inside itself on phones, never the page', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      if (page.viewportSize()!.width >= 640) return;
      const list = page.getByRole('tablist');
      expect(await list.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
      await assertNoOverflow(page, `hero tabs ${locale}`);
    });

    test('every hero tab can be scrolled fully into view on tablets', async ({ page }) => {
      for (const width of [640, 768, 850]) {
        await page.setViewportSize({ width, height: 900 });
        await gotoLocale(page, '/', locale);
        for (const tab of await page.getByRole('tab').all()) {
          await tab.scrollIntoViewIfNeeded();
          const box = (await tab.boundingBox())!;
          expect(box.x, `${width}px`).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width, `${width}px`).toBeLessThanOrEqual(width);
        }
      }
    });

    test('hero card has Book now and WhatsApp of 44px+, DTCM badge inside it', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      const card = page.locator('#hero-card');
      const book = card
        .getByRole('link', { name: /book now|احجز الآن/i })
        .filter({ visible: true });
      const chat = card.getByRole('link', { name: /whatsapp|واتساب/i }).filter({ visible: true });
      for (const link of [book, chat]) {
        expect((await link.first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      expect(await book.first().getAttribute('href')).toMatch(
        new RegExp(`^/${locale}/desert-safaris/`),
      );
      expect(await chat.first().getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
      await expect(card.getByText(/DTCM|دائرة السياحة/)).toBeVisible();
    });

    test('no two hero tabs open the same page; the shared one is a placeholder', async ({
      page,
    }) => {
      await gotoLocale(page, '/', locale);
      const tabs = page.getByRole('tab');
      const hrefs: string[] = [];
      for (let i = 0; i < 6; i++) {
        await tabs.nth(i).scrollIntoViewIfNeeded();
        await tabs.nth(i).click();
        const link = page
          .locator('#hero-card')
          .getByRole('link', { name: /book now|احجز الآن/i })
          .filter({ visible: true })
          .first();
        hrefs.push((await link.getAttribute('href'))!);
      }
      expect(new Set(hrefs).size).toBe(6);
      expect(await page.locator('[role=tab][data-placeholder]').count()).toBeGreaterThanOrEqual(1);
    });

    test('there is no booking form on home and the closing band has two actions', async ({
      page,
    }) => {
      await gotoLocale(page, '/', locale);
      expect(await page.locator('main form').count()).toBe(0);
      const band = page.locator('#book');
      const check = band.locator('a[href="#packages"]');
      const chat = band.locator('a[href^="https://wa.me/"]');
      for (const link of [check, chat]) {
        await expect(link).toBeVisible();
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
    });

    test('experiences mosaic counts come from data and see-all expands it', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      const section = page.locator('#adventures');
      const toggle = section.getByRole('button', { expanded: false });
      const before = await section.locator('a').count();
      expect(before).toBeGreaterThanOrEqual(8);
      await toggle.click();
      expect(await section.locator('a').count()).toBeGreaterThan(before);
    });

    test('every tile added by see-all has its full height', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      await page.locator('#adventures').getByRole('button', { expanded: false }).click();
      const tiles = page.locator('#adventures-more a, #adventures-more button');
      await expect(tiles.first()).toBeVisible();
      for (const tile of await tiles.all()) {
        expect((await tile.boundingBox())!.height).toBeGreaterThan(150);
      }
    });

    test('mobile package rows are compact and Compare all packages is present', async ({
      page,
    }) => {
      await gotoLocale(page, '/', locale);
      const compare = page.locator('#packages').getByRole('link', {
        name: /compare all packages|قارن كل الباقات/i,
      });
      await expect(compare).toBeVisible();
      expect(await compare.getAttribute('href')).toMatch(/\/desert-safaris$/);
      if (page.viewportSize()!.width < 768) {
        const card = page.locator('#packages article').first();
        expect((await card.boundingBox())!.height).toBeLessThan(180);
        // The price block is two lines at most (label, amount) and the amount never wraps.
        const price = card.locator('p.leading-none').first();
        if (await price.count()) {
          expect((await price.boundingBox())!.height).toBeLessThanOrEqual(48);
          const amount = price.locator(':scope > :nth-child(2)');
          expect((await amount.boundingBox())!.height).toBeLessThanOrEqual(26);
        }
      }
    });

    test('mosaic prices stay on one line', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      const amounts = page.locator('#adventures li a span.min-w-0 > span');
      await expect(amounts.first()).toBeVisible();
      for (const amount of await amounts.all()) {
        const lines = await amount.evaluate((el) => el.getClientRects().length);
        expect(lines, (await amount.textContent()) ?? '').toBe(1);
      }
    });

    test('package names are never cut off', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      for (const title of await page.locator('#packages article h3 > span').all()) {
        const clipped = await title.evaluate(
          // Too tall only matters where the box hides it: Arabic glyphs reach below the line box.
          (el) =>
            el.scrollWidth > el.clientWidth + 1 ||
            (getComputedStyle(el).overflow === 'hidden' && el.scrollHeight > el.clientHeight + 1),
        );
        expect(clipped, await title.textContent()).toBe(false);
      }
    });

    test('desktop package cards have a 44px wishlist heart that persists', async ({ page }) => {
      test.skip(page.viewportSize()!.width < 1024, 'desktop cards only');
      await gotoLocale(page, '/', locale);
      const card = page.locator('#packages article').first();
      const heart = card.getByRole('button', { pressed: false });
      await expect(heart).toBeVisible();
      const box = (await heart.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      await heart.click();
      await expect(card.getByRole('button', { pressed: true })).toBeVisible();
      await page.reload({ waitUntil: 'load' });
      await expect(
        page.locator('#packages article').first().getByRole('button', { pressed: true }),
      ).toBeVisible();
    });

    test('FAQ shows five questions', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      const triggers = page
        .locator('#faq-title')
        .locator('xpath=ancestor::section')
        .locator('button[aria-expanded]');
      expect(await triggers.count()).toBe(5);
    });

    test('itinerary shows six steps without overflow', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      expect(await page.locator('#itinerary ol > li').count()).toBe(6);
      await assertNoOverflow(page, `itinerary ${locale}`);
    });

    test('package chips filter the list and All resets it', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      const count = page.getByTestId('package-count');
      const cards = page.locator('#packages article');
      const total = await cards.count();
      expect(total).toBeGreaterThan(1);
      const chips = page.locator('#packages [aria-pressed]');
      await chips.nth(1).click(); // first audience chip
      const filtered = await cards.count();
      expect(filtered).toBeGreaterThan(0);
      expect(filtered).toBeLessThan(total);
      await expect(count).toContainText(String(filtered));
      await chips.nth(0).click();
      expect(await cards.count()).toBe(total);
      await expect(count).toContainText(String(total));
    });

    test('FAQ is keyboard operable', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      const triggers = page
        .locator('#faq-title')
        .locator('xpath=ancestor::section')
        .getByRole('button');
      const last = triggers.last();
      await last.focus();
      await expect(last).toHaveAttribute('aria-expanded', 'false');
      await page.keyboard.press('Enter');
      await expect(last).toHaveAttribute('aria-expanded', 'true');
      expect((await last.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    });

    test('old extras are gone and no board blob URLs leak', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      expect(await page.locator('video').count()).toBe(0);
      expect(await page.locator('#gallery, #intro').count()).toBe(0);
      expect(await page.content()).not.toContain('/_blob/');
      expect(await page.evaluate(() => sessionStorage.getItem('sa_loaded'))).toBeNull();
    });

    test('unfilled ratings and review cards are not rendered', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      await expect(page.locator('#reviews-title')).toHaveCount(0);
      const text = await page.locator('main').innerText();
      for (const forbidden of ['1,284', '180,000', '12 years', '['])
        expect(text).not.toContain(forbidden);
    });
  });
}

test('en headline and cancellation wording', async ({ page }) => {
  await gotoLocale(page, '/', 'en');
  await expect(page.locator('h1')).toHaveText('Pick your desert day.');
  const text = await page.locator('main').innerText();
  expect(text).toMatch(/free cancellation on most/i);
  expect(text).not.toMatch(/every safari/i);
});

test('ar headline, direction and mirrored arrows', async ({ page }) => {
  await gotoLocale(page, '/', 'ar');
  await expect(page.locator('h1')).toContainText('اختر يومك في الصحراء.');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  // Tab order mirrors: the first tab sits at the right edge in Arabic.
  if (page.viewportSize()!.width >= 1024) {
    const tabs = page.getByRole('tab');
    const first = (await tabs.first().boundingBox())!;
    const last = (await tabs.last().boundingBox())!;
    expect(first.x).toBeGreaterThan(last.x);
  }
});

test('home at 390 is within 20% of the board height (7,979px)', async ({ page }) => {
  test.skip(page.viewportSize()!.width !== 390, 'board is drawn at 390');
  await gotoLocale(page, '/', 'en');
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height).toBeGreaterThan(7979 * 0.8);
  expect(height).toBeLessThan(7979 * 1.2);
});
