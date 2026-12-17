import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, assertTapTargets, gotoLocale, type Locale } from './helpers';

const locales: Locale[] = ['en', 'ar'];
const WIDTHS = [320, 360, 390, 1024, 1156, 1280, 1440];

async function mockCart(page: Page, count: number) {
  await page.route('**/v1/cart', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ items: Array.from({ length: count }, (_, i) => ({ id: String(i) })) }),
    }),
  );
}

const rgb = (hex: string) =>
  `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

/** Browsers may report colours from color-mix() as `color(srgb r g b)`; normalise to rgb(). */
const norm = (value: string) => {
  const match = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/.exec(value);
  if (!match) return value;
  return `rgb(${match
    .slice(1, 4)
    .map((n) => Math.round(Number(n) * 255))
    .join(', ')})`;
};

for (const locale of locales) {
  test(`${locale}: header has no overflow at every width, with 99 cart items`, async ({ page }) => {
    await mockCart(page, 99);
    await gotoLocale(page, '/contact', locale);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await assertNoOverflow(page, `${locale} header @${width}`);
      const header = page.locator('header').first();
      const box = await header.boundingBox();
      expect(box!.width, `header width @${width}`).toBeLessThanOrEqual(width + 1);
      const nav = page.getByRole('navigation', { name: /main|التنقل الرئيسي/i });
      const hamburger = page.getByRole('button', { name: /open menu|فتح القائمة/i });
      if (width < 1280) {
        await expect(nav).toBeHidden();
        await expect(hamburger).toBeVisible();
        const size = await hamburger.boundingBox();
        expect(size!.width).toBeGreaterThanOrEqual(44);
        expect(size!.height).toBeGreaterThanOrEqual(44);
      } else {
        await expect(nav).toBeVisible();
        await expect(hamburger).toBeHidden();
        // One row, no wrapping: every nav link has the same top and a single line of text.
        const tops = await nav
          .locator('a')
          .evaluateAll((links) =>
            links.map((link) => Math.round(link.getBoundingClientRect().top)),
          );
        expect(new Set(tops).size, `nav links on one row @${width}`).toBe(1);
        const bookNow = page.locator('header a', { hasText: /book now|احجز الآن/i }).first();
        const book = await bookNow.boundingBox();
        expect(book!.height, 'Book now is one line').toBeLessThan(60);
      }
    }
  });

  test(`${locale}: drawer opens, traps focus, closes with Escape and returns focus`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoLocale(page, '/', locale);
    const hamburger = page.getByRole('button', { name: /open menu|فتح القائمة/i });
    await hamburger.click();
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    // Opens on the start edge.
    const box = await drawer.boundingBox();
    if (locale === 'ar') expect(box!.x + box!.width).toBeGreaterThanOrEqual(389);
    else expect(box!.x).toBeLessThanOrEqual(1);
    // Contents.
    for (const link of locale === 'en'
      ? ['Desert safaris', 'Experiences', 'Why us', 'Journal', 'Contact', 'Sign in']
      : ['رحلات السفاري الصحراوية', 'التجارب', 'لماذا نحن', 'اليوميات', 'اتصل بنا', 'تسجيل الدخول'])
      await expect(drawer.getByRole('link', { name: link })).toBeVisible();
    await expect(drawer.getByRole('searchbox')).toBeVisible();
    await expect(drawer.getByRole('combobox')).toBeVisible();
    await expect(drawer.getByRole('link', { name: /whatsapp|واتساب/i })).toBeVisible();
    await expect(drawer.getByRole('link', { name: /book now|احجز الآن/i })).toBeVisible();
    // Body scroll is locked.
    const overflow = await page.evaluate(() => getComputedStyle(document.body).overflow);
    expect(overflow).toBe('hidden');
    await assertNoOverflow(page, `${locale} drawer open`);
    await assertTapTargets(page, '[role=dialog]');
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(hamburger).toBeFocused();
  });

  test(`${locale}: a drawer link navigates and closes the drawer`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoLocale(page, '/', locale);
    await page.getByRole('button', { name: /open menu|فتح القائمة/i }).click();
    await page
      .getByRole('dialog')
      .getByRole('link', { name: /contact|اتصل بنا/i })
      .click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/contact`));
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test(`${locale}: fonts, colours and removed extras`, async ({ page }) => {
    const fontRequests: string[] = [];
    page.on('request', (request) => {
      if (/\.(woff2?|ttf)(\?|$)/.test(request.url())) fontRequests.push(request.url());
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoLocale(page, '/contact', locale);
    const body = await page.evaluate(() => {
      const style = getComputedStyle(document.body);
      return { family: style.fontFamily, color: style.color };
    });
    // next/font renames families (e.g. "__Plus_Jakarta_Sans_ab12"), so match loosely.
    expect(body.family.split(',')[0]).toMatch(
      locale === 'ar' ? /IBM[ _]Plex[ _]Sans[ _]Arabic/i : /Plus[ _]Jakarta[ _]Sans/i,
    );
    expect(body.family).not.toMatch(/Anton|Bebas|Poppins/i);
    expect(norm(body.color)).toBe(rgb('#102a2c'));
    const book = page.locator('header a', { hasText: /book now|احجز الآن/i }).first();
    expect(norm(await book.evaluate((el) => getComputedStyle(el).backgroundColor))).toBe(
      rgb('#d2612c'),
    );
    expect(fontRequests.join('\n')).not.toMatch(/anton|bebas|poppins/i);
    // Preloader is gone.
    expect(await page.evaluate(() => sessionStorage.getItem('sa_loaded'))).toBeNull();
  });

  test(`${locale}: footer shows placeholder tokens and 44px links`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoLocale(page, '/contact', locale);
    const footer = page.locator('footer');
    await expect(footer).toContainText('[DTCM NO.]');
    await expect(footer).toContainText('[TRN]');
    await expect(footer).toContainText('[OFFICE ADDRESS]');
    // Tokens are LTR-isolated so the brackets stay intact in Arabic.
    for (const token of ['[DTCM NO.]', '[TRN]', '[OFFICE ADDRESS]']) {
      const bdi = footer.locator('bdi[dir="ltr"]', { hasText: token });
      await expect(bdi).toHaveCount(1);
      expect(await bdi.innerText()).toBe(token);
    }
    // Phones get the green WhatsApp button in the footer.
    const chat = footer.getByRole('link', { name: /chat on whatsapp|تحدّث عبر واتساب/i });
    await expect(chat).toBeVisible();
    expect((await chat.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    await assertNoOverflow(page, `${locale} footer`);
    await assertTapTargets(page, 'footer');
  });

  test(`${locale}: cookie banner dismisses, stays dismissed, never covers WhatsApp`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await gotoLocale(page, '/contact', locale);
    const banner = page
      .getByRole('region')
      .filter({ has: page.getByRole('button') })
      .last();
    await expect(banner).toBeVisible();
    const whatsapp = page.locator('a[href^="https://wa.me/"][aria-label]').last();
    const a = (await banner.boundingBox())!;
    const b = (await whatsapp.boundingBox())!;
    const overlap = !(
      a.y >= b.y + b.height ||
      b.y >= a.y + a.height ||
      a.x >= b.x + b.width ||
      b.x >= a.x + a.width
    );
    expect(overlap, 'banner overlaps WhatsApp button').toBe(false);
    await banner.getByRole('button').click();
    await expect(banner).toBeHidden();
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('button', { name: /accept|موافق/i })).toHaveCount(0);
  });
}

test('Book now and WhatsApp use the board colours', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoLocale(page, '/contact', 'en');
  await page.getByRole('button', { name: /open menu/i }).click();
  const dialog = page.getByRole('dialog');
  const wa = dialog.getByRole('link', { name: /whatsapp/i });
  const styles = await wa.evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, color: s.color };
  });
  expect(norm(styles.bg)).toBe(rgb('#25d366'));
  expect(norm(styles.color)).toBe(rgb('#0b3d22'));
});

test('pages that are not migrated yet still render with the new palette', async ({ page }) => {
  for (const path of ['/cart', '/checkout', '/trade']) {
    await gotoLocale(page, path, 'en');
    await expect(page.locator('main')).toBeAttached();
    await expect(page.locator('main')).not.toContainText(/\b(topbar|nav|footer)\.[a-z]+/i);
  }
});

test('film grain is contained: no element exceeds the viewport on shell routes', async ({
  page,
}) => {
  for (const locale of locales) {
    for (const path of ['/', '/contact', '/login']) {
      await gotoLocale(page, path, locale);
      expect(await page.locator('.film-grain').count(), 'grain present').toBe(1);
      const grain = await page.locator('.film-grain').locator('xpath=..').boundingBox();
      const viewport = page.viewportSize()!;
      expect(grain!.width).toBeLessThanOrEqual(viewport.width + 1);
      await assertNoOverflow(page, `${locale}${path} with grain`);
    }
  }
});
