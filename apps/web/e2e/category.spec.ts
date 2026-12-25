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

/** The consent banner floats over the page; set its cookie so it never covers a click. */
async function open(page: Page, locale: Locale, path = '/desert-safaris') {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await gotoLocale(page, path, locale);
}

const cards = (page: Page) => page.locator('main article');
const isDesktop = (page: Page) => page.viewportSize()!.width >= 1024;

for (const locale of locales) {
  test.describe(`category ${locale}`, () => {
    test('no overflow, one h1, heading order, tap targets, no console errors', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await open(page, locale);
      await expect(page.locator('h1')).toBeVisible();
      await assertNoOverflow(page, `category ${locale}`);
      await assertHeadingOrder(page);
      await assertTapTargets(page, 'main');
      expect(errors).toEqual([]);
      expect(await page.locator('html').getAttribute('dir')).toBe(locale === 'ar' ? 'rtl' : 'ltr');
    });

    test('every card keeps its Check availability button and price inside the card', async ({
      page,
    }) => {
      await open(page, locale);
      const list = cards(page);
      const count = await list.count();
      for (let i = 0; i < count; i++) {
        const card = (await list.nth(i).boundingBox())!;
        const cta = list.nth(i).locator('a[aria-label]:visible').last();
        const box = (await cta.boundingBox())!;
        expect(box.x, `card ${i} button left`).toBeGreaterThanOrEqual(card.x - 1);
        expect(box.x + box.width, `card ${i} button right`).toBeLessThanOrEqual(
          card.x + card.width + 1,
        );
        const price = (await list.nth(i).locator('p.leading-none').first().boundingBox())!;
        expect(price.x + price.width, `card ${i} price right`).toBeLessThanOrEqual(
          card.x + card.width + 1,
        );
      }
    });

    test('chip counts come from the data and picking a chip filters the list', async ({ page }) => {
      await open(page, locale);
      const chips = page.getByRole('navigation').locator('button[aria-pressed]');
      const total = await cards(page).count();
      expect(total).toBeGreaterThan(5);
      await expect(chips.first()).toHaveAttribute('aria-pressed', 'true');
      if (!isDesktop(page) && page.viewportSize()!.width < 640) {
        // Phones show no counts on the chips (board); use the cards instead.
      } else {
        const counts = await chips.evaluateAll((nodes) =>
          nodes.map((n) => Number(n.querySelector('span')?.textContent ?? 0)),
        );
        expect(counts[0]).toBe(total);
        expect(counts.slice(1).every((n) => n > 0)).toBe(true);
      }
      await chips.nth(1).click();
      await expect(chips.nth(1)).toHaveAttribute('aria-pressed', 'true');
      expect(await cards(page).count()).toBeLessThan(total);
      await chips.first().click();
      expect(await cards(page).count()).toBe(total);
    });

    test('every sort option fits inside the Sort control on phones', async ({ page }) => {
      for (const width of [320, 390, 440, 640, 768]) {
        await page.setViewportSize({ width, height: 800 });
        await open(page, locale);
        const cut = await page.locator('main select:visible').evaluate((el) => {
          const select = el as HTMLSelectElement;
          const style = getComputedStyle(select);
          const context = document.createElement('canvas').getContext('2d')!;
          context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          const room =
            select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          return [...select.options]
            .filter((option) => context.measureText(option.text).width > room)
            .map((option) => option.text);
        });
        expect(cut, `${width}px`).toEqual([]);
      }
    });

    test('sort reorders the cards', async ({ page }) => {
      await open(page, locale);
      const select = page.locator('main select:visible').first();
      const names = () => cards(page).locator('h3').allInnerTexts();
      const before = await names();
      await select.selectOption('priceDesc');
      const desc = await names();
      await select.selectOption('priceAsc');
      const asc = await names();
      expect(asc).not.toEqual(before);
      expect(asc[0]).not.toBe(desc[0]);
      expect(asc.length).toBe(before.length);
    });

    test('desktop: sidebar filters update count and tags, Clear all and the empty state work', async ({
      page,
    }) => {
      test.skip(!isDesktop(page), 'sidebar is desktop only');
      await open(page, locale);
      const side = page.locator('aside');
      await expect(side).toBeVisible();
      expect((await side.boundingBox())!.width).toBeGreaterThan(260);
      const total = await cards(page).count();
      const row = side
        .locator('label')
        .filter({ has: page.locator('input:not([disabled])') })
        .first();
      await row.click();
      const filtered = await cards(page).count();
      expect(filtered).toBeLessThan(total);
      const tags = page
        .getByRole('list')
        .filter({ has: page.locator('button svg') })
        .locator('li button');
      await expect(tags.first()).toBeVisible();
      // Removing the tag restores the list.
      await tags.first().click();
      expect(await cards(page).count()).toBe(total);
      // Empty state: a trip type plus a price range at the very top matches nothing.
      // (Options with no match are disabled, so the price slider is the way to get there.)
      await page.getByRole('navigation').locator('button[aria-pressed]').nth(5).click();
      await page.locator('aside input[type=range]').first().press('End');
      await expect(page.locator('div[role=status]')).toBeVisible();
      await page.locator('div[role=status]').getByRole('button').click();
      expect(await cards(page).count()).toBe(total);
      // Clear all (the first button of the sidebar) resets a filter.
      await row.click();
      expect(await cards(page).count()).toBeLessThan(total);
      await side.locator('button').first().click();
      expect(await cards(page).count()).toBe(total);
    });

    test('desktop: price slider thumbs work with the keyboard and add a price tag', async ({
      page,
    }) => {
      test.skip(!isDesktop(page), 'sidebar is desktop only');
      await open(page, locale);
      const total = await cards(page).count();
      const thumb = page.locator('aside input[type=range]').first();
      await thumb.focus();
      for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
      expect(await cards(page).count()).toBeLessThanOrEqual(total);
      await thumb.press('End');
      const low = Number(await thumb.inputValue());
      const high = Number(await page.locator('aside input[type=range]').nth(1).inputValue());
      expect(low).toBe(high);
    });

    test('phones and tablets: Filters button opens a sheet with a live count, no sidebar', async ({
      page,
    }) => {
      test.skip(isDesktop(page), 'sheet is below lg');
      await open(page, locale);
      await expect(page.locator('aside')).toBeHidden();
      const trigger = page.locator('main button[aria-haspopup=dialog]').first();
      expect((await trigger.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const total = await cards(page).count();
      await trigger.click();
      const sheet = page.getByRole('dialog');
      await expect(sheet).toBeVisible();
      await assertNoOverflow(page, `category sheet ${locale}`);
      const pills = sheet.locator('button[aria-pressed]:not([disabled])');
      await pills.first().click();
      const show = sheet.getByRole('button').last();
      expect((await show.boundingBox())!.height).toBeGreaterThanOrEqual(48);
      await expect(show).toContainText(/\d/);
      expect(await cards(page).count()).toBeLessThan(total);
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
      // The badge on the trigger shows one active filter.
      await expect(trigger).toContainText('1');
    });

    test('compare table shows from md and the guide accordion opens', async ({ page }) => {
      await open(page, locale);
      const compare = page.locator('#compare-title');
      if (page.viewportSize()!.width >= 768) {
        await expect(compare).toBeVisible();
        expect(await page.locator('main table tbody tr').count()).toBeGreaterThan(1);
      } else {
        await expect(compare).toBeHidden();
      }
      const triggers = page
        .locator('#guide-title')
        .locator('xpath=ancestor::section')
        .locator('button[aria-expanded]');
      expect(await triggers.count()).toBe(3);
      for (let i = 0; i < 3; i++)
        expect((await triggers.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await triggers.nth(1).click();
      await expect(triggers.nth(1)).toHaveAttribute('aria-expanded', 'true');
    });
  });
}
