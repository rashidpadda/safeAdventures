import { expect, type Page } from '@playwright/test';

export type Locale = 'en' | 'ar';

/** Opens `/{locale}{path}` and waits for the document to be ready. */
export async function gotoLocale(page: Page, path: string, locale: Locale = 'en') {
  const clean = path === '/' ? '' : path;
  const response = await page.goto(`/${locale}${clean}`, { waitUntil: 'load' });
  await page.waitForLoadState('networkidle').catch(() => undefined);
  return response;
}

/** G1: no horizontal overflow of the document and no element wider than the viewport. */
export async function assertNoOverflow(page: Page, label = '') {
  const result = await page.evaluate(() => {
    const width = window.innerWidth;
    const doc = document.documentElement;
    const offenders: string[] = [];
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.position === 'fixed')
        continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      // Ignore content that lives inside its own horizontal scroller.
      let clipped = false;
      for (let parent = el.parentElement; parent; parent = parent.parentElement) {
        const overflowX = getComputedStyle(parent).overflowX;
        if (overflowX !== 'visible' && parent.getBoundingClientRect().width <= width + 1) {
          clipped = true;
          break;
        }
      }
      if (clipped) continue;
      if (rect.right > width + 1 || rect.left < -1) {
        offenders.push(
          `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} [${Math.round(rect.left)}..${Math.round(rect.right)}]`,
        );
      }
    }
    return { scrollWidth: doc.scrollWidth, innerWidth: width, offenders: offenders.slice(0, 8) };
  });
  expect(
    result.scrollWidth,
    `${label} scrollWidth ${result.scrollWidth} > ${result.innerWidth}`,
  ).toBeLessThanOrEqual(result.innerWidth);
  expect(result.offenders, `${label} elements wider than the viewport`).toEqual([]);
}

/** G2: interactive elements measure at least 44x44 CSS px at widths <= 1024. Inline links in prose are exempt. */
export async function assertTapTargets(page: Page, scope = 'body') {
  const viewport = page.viewportSize();
  if (!viewport || viewport.width > 1024) return;
  const small = await page.evaluate((root) => {
    const selector = 'a, button, input:not([type=hidden]), select, textarea, [role=button]';
    const out: string[] = [];
    for (const el of Array.from(
      document.querySelector(root)?.querySelectorAll<HTMLElement>(selector) ?? [],
    )) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (el.closest('.sr-only') || el.classList.contains('sr-only')) continue;
      if (el instanceof HTMLInputElement && ['checkbox', 'radio'].includes(el.type)) continue;
      // Inline text links inside paragraphs are exempt.
      if (el.tagName === 'A' && el.closest('p, li > span') && style.display === 'inline') continue;
      if (rect.width < 43.5 || rect.height < 43.5) {
        out.push(
          `${el.tagName.toLowerCase()} "${(el.textContent ?? el.getAttribute('aria-label') ?? '').trim().slice(0, 30)}" ${Math.round(rect.width)}x${Math.round(rect.height)}`,
        );
      }
    }
    return out.slice(0, 12);
  }, scope);
  expect(small, 'tap targets smaller than 44x44').toEqual([]);
}

/** G7: exactly one h1 and heading levels never skip downwards by more than one. */
export async function assertHeadingOrder(page: Page) {
  const levels = await page.evaluate(() =>
    Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).map((h) => Number(h.tagName[1])),
  );
  expect(
    levels.filter((level) => level === 1),
    'exactly one h1',
  ).toHaveLength(1);
  let previous = 1;
  for (const level of levels) {
    expect(level - previous, `heading jump to h${level} after h${previous}`).toBeLessThanOrEqual(1);
    previous = level;
  }
}

/** G8: collects console errors and failed requests, ignoring `/v1/*` (API may be down). */
export function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    // Browser reports failed API requests as console errors too.
    if (/\/v1\//.test(text) || /Failed to load resource/.test(text)) return;
    errors.push(text);
  });
  page.on('pageerror', (error) => errors.push(error.message));
  // Third-party embeds (maps, analytics) may be unreachable in CI: only same-origin failures count.
  const sameOrigin = (url: string) =>
    new URL(url).origin === new URL(page.url() || 'http://x').origin ||
    url.startsWith(process.env.E2E_BASE_URL ?? 'http://localhost:3100');
  page.on('requestfailed', (request) => {
    if (!/\/v1\//.test(request.url()) && sameOrigin(request.url()))
      errors.push(`requestfailed ${request.url()}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400 && !/\/v1\//.test(response.url()) && sameOrigin(response.url()))
      errors.push(`${response.status()} ${response.url()}`);
  });
  return errors;
}

/**
 * Adds the current product page's selection to the cart through the real UI (needs the API).
 * Phones open the booking sheet from the bar first. A date three days out is chosen; the time is
 * either the single offered one (asserted to be selected for us) or `slotIndex` of several.
 * The time must be selected before Add to cart is pressed.
 */
export async function addToCartViaUi(page: Page, options: { slotIndex?: number } = {}) {
  const phone = page.viewportSize()!.width < 1024;
  if (phone) await page.getByTestId('mobile-book-bar').getByRole('button').click();
  const scope = phone ? page.getByRole('dialog') : page.locator('main');
  if (phone) {
    // The chips are today and the next three days: take the last one.
    await scope.locator('button[aria-pressed]').last().click();
  } else {
    const date = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    await scope.locator('input[type=date]').first().fill(date);
  }
  const slots = scope.locator('input[type=radio][name$="-slot"]');
  await expect(slots.first()).toBeAttached();
  if ((await slots.count()) > 1) await slots.nth(options.slotIndex ?? 0).check({ force: true });
  await expect(scope.locator('input[type=radio][name$="-slot"]:checked')).toHaveCount(1);
  await scope
    .getByRole('button', { name: /add to cart|أضف إلى السلة/i })
    .first()
    .click();
}
