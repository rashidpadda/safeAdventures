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

    test('hero tiles swipe inside their own track; pager and arrows work on desktop', async ({
      page,
    }) => {
      await gotoLocale(page, '/', locale);
      const track = page.getByRole('list', { name: /safari types|أنواع الرحلات/i });
      const before = await page.evaluate(() => document.documentElement.scrollWidth);
      const scrolls = await track.evaluate((el) => el.scrollWidth > el.clientWidth);
      expect(scrolls, 'track scrolls horizontally').toBe(true);
      const width = page.viewportSize()!.width;
      if (width >= 1024) {
        const pager = page.locator('p[dir=ltr][aria-live=polite]').first();
        await expect(pager).toContainText('01');
        await page.getByRole('button', { name: /next safari|الرحلة التالية/i }).click();
        await expect(pager).toContainText('02');
        await page.getByRole('button', { name: /previous safari|الرحلة السابقة/i }).click();
        await expect(pager).toContainText('01');
      } else {
        const moved = await track.evaluate(async (el) => {
          el.scrollBy({
            left: el.clientWidth * (getComputedStyle(el).direction === 'rtl' ? -1 : 1),
          });
          await new Promise((resolve) => setTimeout(resolve, 600));
          return Math.abs(el.scrollLeft) > 10;
        });
        expect(moved).toBe(true);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(before);
    });

    test('each tile has Book now and WhatsApp buttons of 44px or more', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      const first = page
        .getByRole('list', { name: /safari types|أنواع الرحلات/i })
        .locator('li')
        .first();
      const book = first.getByRole('link', { name: /book now|احجز الآن/i });
      const chat = first.getByRole('link', { name: /whatsapp|واتساب/i });
      for (const link of [book, chat]) {
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      expect(await book.getAttribute('href')).toMatch(new RegExp(`^/${locale}/desert-safaris/`));
      expect(await chat.getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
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

    test('unconfirmed claims are marked data-placeholder and shown as tokens', async ({ page }) => {
      await gotoLocale(page, '/', locale);
      const marked = page.locator('[data-placeholder]');
      expect(await marked.count()).toBeGreaterThanOrEqual(4);
      const text = await page.locator('main').innerText();
      for (const forbidden of ['1,284', '180,000', '12 years'])
        expect(text).not.toContain(forbidden);
      expect(text).toContain('[RATING]');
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
  if (page.viewportSize()!.width >= 1024) {
    const transform = await page
      .getByRole('button', { name: 'الرحلة التالية' })
      .locator('svg')
      .evaluate((el) => getComputedStyle(el).transform);
    expect(transform).not.toBe('none');
  }
});
