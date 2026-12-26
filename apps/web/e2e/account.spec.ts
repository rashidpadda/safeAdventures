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
const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;

/** A date `days` from now as "YYYY-MM-DD" (Dubai is UTC+4: only whole days matter here). */
const inDays = (days: number) =>
  new Date(Date.now() + 4 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);

function trip(date: string, patch: Record<string, unknown> = {}) {
  return {
    id: 'i1',
    title: { en: 'Evening Safari', ar: 'سفاري المساء' },
    date,
    slot: '14:30',
    pax: { adult: 2, child: 1, infant: 0 },
    imageKey: 'dune-bashing',
    productSlug: 'classic-evening-safari',
    categorySlug: 'desert-safaris',
    lineTotalMinor: 25800,
    cancellation: { kind: 'free_until_hours', hours: 24 },
    ...patch,
  };
}

function order(id: string, reference: string, status: string, date: string, patch = {}) {
  return {
    id,
    reference,
    email: 'sophie@example.com',
    status,
    paymentMode: 'online',
    pickup: 'JW Marriott Marquis, Business Bay',
    items: [trip(date)],
    totals: { totalMinor: 25800 },
    vouchers: [],
    ...patch,
  };
}

const profile = (patch = {}) => ({
  id: 'u1',
  email: 'sophie@example.com',
  name: 'Sophie Martin',
  phone: '+447700900418',
  savedTravellers: [{ id: 't1', firstName: 'Omar', lastName: 'Khan' }],
  wishlist: [],
  ...patch,
});

async function mockAccount(
  page: Page,
  orders = [
    order('o1', 'SA-48217', 'confirmed', inDays(23)),
    order('o2', 'SA-10001', 'confirmed', inDays(-30)),
    order('o3', 'SA-10002', 'cancelled', inDays(-10)),
  ],
  me: Record<string, unknown> = profile(),
) {
  await consent(page);
  await page.route('**/v1/me', (route) => route.fulfill({ json: me }));
  await page.route('**/v1/me/orders', (route) => route.fulfill({ json: orders }));
}

for (const locale of locales) {
  test.describe(`account ${locale}`, () => {
    test('layout: sidebar on desktop, tab row on phones, no overflow', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await mockAccount(page);
      await gotoLocale(page, '/account', locale);
      await expect(page.locator('main h1')).toHaveCount(1);
      await expect(page.getByText('SA-48217').first()).toBeVisible();
      await assertHeadingOrder(page);
      await assertNoOverflow(page, `account ${locale}`);
      await assertTapTargets(page, 'main');
      const nav = page.locator('main aside nav button');
      await expect(nav).toHaveCount(4);
      if (isDesktop(page)) {
        await expect(page.locator('main aside')).toBeVisible();
      } else {
        // Phones show the email under the name and put the logout link after the content.
        await expect(page.getByText('sophie@example.com').first()).toBeVisible();
      }
      expect(errors).toEqual([]);
    });

    test('bookings split into upcoming and past, with counts and Book again', async ({ page }) => {
      await mockAccount(page);
      await gotoLocale(page, '/account', locale);
      const pills = page.locator('button[aria-pressed]');
      await expect(pills).toHaveCount(2);
      await expect(pills.nth(0)).toContainText('1');
      await expect(pills.nth(1)).toContainText('2');
      await expect(page.getByText('SA-48217')).toBeVisible();
      await expect(page.getByText('SA-10001')).toHaveCount(0);
      await pills.nth(1).click();
      await expect(page.getByText('SA-10001')).toBeVisible();
      await expect(page.getByText('SA-10002')).toBeVisible();
      await expect(page.locator('a[href*="classic-evening-safari"]').first()).toBeVisible();
    });

    test('upcoming card: voucher links to the order page, change date opens WhatsApp', async ({
      page,
    }) => {
      await mockAccount(page);
      await gotoLocale(page, '/account', locale);
      await expect(page.locator('a[href*="/orders/SA-48217"]')).toBeVisible();
      await expect(page.locator('main a[href^="https://wa.me"]').first()).toBeAttached();
    });

    test('cancel inside the free window shows the refund, then cancels after a confirm', async ({
      page,
    }) => {
      let cancelled = false;
      let calls = 0;
      await mockAccount(page);
      await page.route('**/v1/me/orders', (route) =>
        route.fulfill({
          json: [order('o1', 'SA-48217', cancelled ? 'cancelled' : 'confirmed', inDays(23))],
        }),
      );
      await page.route('**/v1/orders/o1/cancel', (route) => {
        calls += 1;
        cancelled = true;
        return route.fulfill({ json: { status: 'cancelled' } });
      });
      await gotoLocale(page, '/account', locale);
      await page
        .locator('article button', { hasText: /Cancel|إلغاء/ })
        .first()
        .click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText(/258/);
      expect(calls).toBe(0);
      await dialog.locator('button').last().click();
      await expect(dialog).toBeHidden();
      expect(calls).toBe(1);
      await expect(page.locator('article')).toHaveCount(0);
    });

    test('a cancel held up by an unconfirmed refund asks to try again shortly', async ({
      page,
    }) => {
      await mockAccount(page);
      await page.route('**/v1/orders/o1/cancel', (route) =>
        route.fulfill({ status: 409, json: { statusCode: 409, code: 'REFUND_UNCONFIRMED' } }),
      );
      await gotoLocale(page, '/account', locale);
      await page
        .locator('article button', { hasText: /Cancel|إلغاء/ })
        .first()
        .click();
      const dialog = page.getByRole('dialog');
      await dialog.locator('button').last().click();
      await expect(dialog.getByRole('alert')).toContainText(
        /try again shortly|حاول مرة أخرى بعد قليل/,
      );
      await expect(dialog.getByRole('alert')).not.toContainText(/no longer|لم يعد/);
    });

    test('cancel outside the window says so and offers no confirm', async ({ page }) => {
      let calls = 0;
      // A trip that starts in two hours (Dubai wall clock): inside the 24 h window, and still
      // upcoming whatever time of day the test runs.
      const soon = new Date(Date.now() + 2 * 3_600_000 + 4 * 3_600_000).toISOString();
      await mockAccount(page, [
        order('o1', 'SA-48217', 'confirmed', soon.slice(0, 10), {
          items: [trip(soon.slice(0, 10), { slot: soon.slice(11, 16) })],
        }),
      ]);
      await page.route('**/v1/orders/o1/cancel', (route) => {
        calls += 1;
        return route.fulfill({ status: 409, json: {} });
      });
      await gotoLocale(page, '/account', locale);
      await page
        .locator('article button', { hasText: /Cancel|إلغاء/ })
        .first()
        .click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      // Only the Close button is left: nothing can be confirmed.
      await expect(dialog.locator('button')).toHaveCount(2);
      expect(calls).toBe(0);
    });

    test('saved travellers: add and remove', async ({ page }) => {
      let added: Record<string, string> | null = null;
      await mockAccount(page);
      await page.route('**/v1/me/travellers', (route) => {
        added = route.request().postDataJSON();
        return route.fulfill({ json: profile() });
      });
      await page.route('**/v1/me/travellers/t1', (route) => route.fulfill({ json: profile() }));
      await gotoLocale(page, '/account?tab=travellers', locale);
      await expect(page.getByText('Omar Khan')).toBeVisible();
      await page.locator('main form input').nth(0).fill('Layla');
      await page.locator('main form input').nth(1).fill('Ali');
      await page.locator('main form button[type=submit]').click();
      await expect.poll(() => added).toEqual({ firstName: 'Layla', lastName: 'Ali' });
    });

    test('profile: saves name and phone, delete needs a confirm step', async ({ page }) => {
      let patched: Record<string, string> | null = null;
      let deleted = 0;
      await mockAccount(page);
      await page.route('**/v1/me', (route) => {
        if (route.request().method() === 'PATCH') {
          patched = route.request().postDataJSON();
          return route.fulfill({ json: profile() });
        }
        if (route.request().method() === 'DELETE') {
          deleted += 1;
          return route.fulfill({ json: { ok: true } });
        }
        return route.fulfill({ json: profile() });
      });
      await gotoLocale(page, '/account?tab=profile', locale);
      await page.locator('main form input').first().fill('Sophie M Martin');
      await page.locator('main form button[type=submit]').click();
      await expect.poll(() => patched).toEqual({ name: 'Sophie M Martin', phone: '+447700900418' });
      // The delete button first only asks to confirm.
      await page
        .getByRole('button', { name: /Delete my account data|احذفوا بيانات حسابي/ })
        .click();
      expect(deleted).toBe(0);
      await page.getByRole('button', { name: /Yes, delete|نعم، احذفوا/ }).click();
      await expect.poll(() => deleted).toBe(1);
    });

    test('profile: the last owner is told why the account stays', async ({ page }) => {
      await mockAccount(page);
      await page.route('**/v1/me', (route) =>
        route.request().method() === 'DELETE'
          ? route.fulfill({ status: 409, json: { statusCode: 409, code: 'LAST_OWNER' } })
          : route.fulfill({ json: profile() }),
      );
      await gotoLocale(page, '/account?tab=profile', locale);
      await page
        .getByRole('button', { name: /Delete my account data|احذفوا بيانات حسابي/ })
        .click();
      await page.getByRole('button', { name: /Yes, delete|نعم، احذفوا/ }).click();
      await expect(page.getByRole('main').getByRole('alert')).toContainText(
        /only owner|المالك الوحيد/,
      );
    });

    test('logged out: /account asks to log in, /wishlist works without a sidebar', async ({
      page,
    }) => {
      await consent(page);
      await page.route('**/v1/me', (route) => route.fulfill({ status: 401, json: {} }));
      await gotoLocale(page, '/account', locale);
      await expect(page.locator('main a[href*="/login"]')).toBeVisible();
      await page.addInitScript(() =>
        localStorage.setItem('sa_wishlist', JSON.stringify(['classic-evening-safari'])),
      );
      await gotoLocale(page, '/wishlist', locale);
      await expect(page.locator('main h1')).toHaveCount(1);
      await expect(page.locator('main aside')).toHaveCount(0);
      await expect(page.locator('main ul a[href*="classic-evening-safari"]').first()).toBeVisible();
      // The "Not logged in?" note is there.
      await expect(page.locator('main a[href*="desert-safaris"]').last()).toBeVisible();
      await assertNoOverflow(page, `wishlist ${locale}`);
      await assertTapTargets(page, 'main');
    });

    test('wishlist: a shared link shows the list read-only, no hearts, no share button', async ({
      page,
    }) => {
      await consent(page);
      await page.route('**/v1/me', (route) => route.fulfill({ status: 401, json: {} }));
      await gotoLocale(page, '/wishlist?ids=classic-evening-safari,../etc', locale);
      await expect(page.locator('main ul a[href*="classic-evening-safari"]').first()).toBeVisible();
      await expect(page.locator('main ul > li')).toHaveCount(1);
      await expect(page.locator('main [aria-pressed]')).toHaveCount(0);
    });

    test('wishlist when logged in shows the sidebar and no logged-out note', async ({ page }) => {
      await mockAccount(page);
      await page.addInitScript(() =>
        localStorage.setItem('sa_wishlist', JSON.stringify(['classic-evening-safari'])),
      );
      await gotoLocale(page, '/wishlist', locale);
      await expect(page.locator('main aside nav button')).toHaveCount(4);
      await expect(page.locator('main ul a[href*="classic-evening-safari"]').first()).toBeVisible();
    });
  });
}

// Needs the API (MONGO_MEMORY=true) and `E2E_API=1`: a new account has an empty bookings tab and
// can add a saved traveller that survives a reload.
test('@api a new account starts empty and keeps a saved traveller', async ({ page }) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  await consent(page);
  const email = `acct-${Date.now()}@example.com`;
  await gotoLocale(page, '/register', 'en');
  await page.locator('input[name=first]').fill('Sophie');
  await page.locator('input[name=last]').fill('Martin');
  await page.locator('input[name=email]').fill(email);
  await page.locator('input[name=password]').fill('longenough123');
  await page.locator('main form button[type=submit]').click();
  await expect(page).toHaveURL(/\/account/);
  await expect(page.getByText('Hi Sophie.')).toBeVisible();
  await gotoLocale(page, '/account?tab=travellers', 'en');
  await page.locator('main form input').nth(0).fill('Omar');
  await page.locator('main form input').nth(1).fill('Khan');
  await page.locator('main form button[type=submit]').click();
  await expect(page.getByText('Omar Khan')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Omar Khan')).toBeVisible();
});

async function registerViaUi(page: Page, email: string) {
  await gotoLocale(page, '/register', 'en');
  await page.locator('input[name=first]').fill('Sophie');
  await page.locator('input[name=last]').fill('Martin');
  await page.locator('input[name=email]').fill(email);
  await page.locator('input[name=password]').fill('longenough123');
  await page.locator('main form button[type=submit]').click();
  await expect(page).toHaveURL(/\/account/);
}

// Needs the API and `E2E_API=1`. The wishlist is kept on the device and is sent to the account
// only when the visitor logs in or registers; hearts tapped afterwards stay on the device.
test('@api a guest wishlist follows the new account, and hearts persist across a reload', async ({
  page,
}) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  await consent(page);
  await page.addInitScript(() => {
    if (!localStorage.getItem('sa_wishlist'))
      localStorage.setItem('sa_wishlist', JSON.stringify(['classic-evening-safari']));
  });
  await registerViaUi(page, `wish-${Date.now()}@example.com`);
  // The saved safari was merged into the account on the server.
  const saved = await page.context().request.get('/v1/me/wishlist');
  expect(saved.ok()).toBe(true);
  expect((await saved.json()).slugs).toContain('classic-evening-safari');

  await gotoLocale(page, '/wishlist', 'en');
  const card = page.locator('main ul a[href*="classic-evening-safari"]').first();
  await expect(card).toBeVisible();
  await page.reload();
  await expect(page.locator('main ul a[href*="classic-evening-safari"]').first()).toBeVisible();

  // Remove it with the heart: it stays gone after a reload.
  await page.locator('main ul [aria-pressed="true"]').first().click();
  await expect(page.locator('main ul a[href*="classic-evening-safari"]')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('main ul a[href*="classic-evening-safari"]')).toHaveCount(0);
});

// Needs the API and `E2E_API=1`: a booking made while logged in appears under Upcoming, and
// cancelling it inside the free window (refund preview, then confirm) moves it to Past.
for (const access of ['a fresh', 'an expired'] as const) {
  test(`@api cancelling a booking in the free window with ${access} access cookie`, async ({
    page,
  }) => {
    test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
    await consent(page);
    const email = `cancel-${Date.now()}@example.com`;
    await registerViaUi(page, email);
    const api = page.context().request;
    const detail = await (await api.get('/v1/catalog/products/classic-evening-safari')).json();
    const variant = detail.variants[0];
    const added = await api.post('/v1/cart/items', {
      data: {
        productId: detail.id,
        variantId: variant.id,
        date: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10),
        slot: variant.slots[0],
        pax: { adult: 1, child: 0, infant: 0 },
        addons: [],
      },
    });
    expect(added.ok()).toBe(true);
    await gotoLocale(page, '/checkout', 'en');
    await page.locator('#checkout-name').fill('Sophie Martin');
    await page.locator('#checkout-email').fill(email);
    await page.locator('#checkout-phone').fill('050 123 4567');
    await page.locator('#checkout-terms').check();
    await page
      .locator('form button[type=submit]:visible, [data-testid=checkout-bar] button')
      .first()
      .click();
    await expect(page).toHaveURL(/\/orders\/(SA-[A-Z0-9-]+)/);
    const reference = /\/orders\/([^/?]+)/.exec(page.url())![1];

    await gotoLocale(page, '/account', 'en');
    await expect(page.getByText(reference).first()).toBeVisible();
    await page.locator('article button', { hasText: 'Cancel' }).first().click();
    const dialog = page.getByRole('dialog');
    // Refund preview first, nothing is cancelled yet.
    await expect(dialog).toContainText(/refund|Nothing was paid/i);
    // Only the 15-minute cookie goes; the refresh cookie stays.
    if (access === 'an expired') await page.context().clearCookies({ name: 'sa_access' });
    await dialog.getByRole('button', { name: 'Cancel booking' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('article')).toHaveCount(0);
    await page.locator('button[aria-pressed]').nth(1).click();
    await expect(page.getByText(reference).first()).toBeVisible();
    // Scoped to the Past list: a hidden duplicate pill exists for the other breakpoint.
    await expect(
      page
        .getByRole('region', { name: 'Past' })
        .getByText('Cancelled')
        .filter({ visible: true })
        .first(),
    ).toBeVisible();

    // The dev adapter marks the order paid, so cancelling inside the free window refunds it.
    const lookup = await api.get(
      `/v1/orders/lookup?email=${encodeURIComponent(email)}&reference=${encodeURIComponent(reference)}`,
    );
    expect((await lookup.json()).status).toBe('refunded');
  });
}

// Needs the API and `E2E_API=1`. Hearts are sent to the account while signed in: a heart on one
// device shows up on another device after login, and a removal there reaches the first device.
test('@api hearts sync between two signed-in devices', async ({ page, browser }) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  const slug = 'classic-evening-safari';
  const card = (p: Page) => p.locator('main ul a[href$="/classic-evening-safari"]');
  const serverSlugs = async (p: Page) =>
    ((await (await p.context().request.get('/v1/me/wishlist')).json()).slugs as string[]) ?? [];

  // Device A: sign up, then heart the safari on the listing.
  await consent(page);
  const email = `sync-${Date.now()}@example.com`;
  await registerViaUi(page, email);
  await gotoLocale(page, '/desert-safaris', 'en');
  const heart = page
    .locator('li', { has: page.locator(`a[href$="/${slug}"]`) })
    .locator('button[aria-pressed]')
    .first();
  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => serverSlugs(page)).toContain(slug);

  // Device B: a fresh browser context logs in and sees it on the wishlist page.
  const contextB = await browser.newContext({ baseURL: page.url().split('/en/')[0] });
  const b = await contextB.newPage();
  await consent(b);
  await gotoLocale(b, '/login', 'en');
  await b.locator('input[name=email]').fill(email);
  await b.locator('input[name=password]').fill('longenough123');
  await b.locator('main form button[type=submit]').click();
  await expect(b).toHaveURL(/\/account/);
  await gotoLocale(b, '/wishlist', 'en');
  await expect(card(b).first()).toBeVisible();

  // B removes it with the heart: the account list loses it.
  await b.locator('main ul [aria-pressed="true"]').first().click();
  await expect(card(b)).toHaveCount(0);
  await expect.poll(() => serverSlugs(b)).not.toContain(slug);

  // A reloads the wishlist page: the removal has reached it.
  await gotoLocale(page, '/wishlist', 'en');
  await expect(card(page)).toHaveCount(0);
  await contextB.close();
});

test('a failed wishlist sync puts the heart back and says so', async ({ page }) => {
  await mockAccount(page);
  await page.route('**/v1/me/wishlist', (route) => route.fulfill({ status: 500, json: {} }));
  await gotoLocale(page, '/desert-safaris', 'en');
  const heart = page
    .locator('li', { has: page.locator('a[href$="/classic-evening-safari"]') })
    .locator('button[aria-pressed]')
    .first();
  await heart.click();
  await expect(page.getByText(/could not save that change/)).toBeVisible();
  await expect(heart).toHaveAttribute('aria-pressed', 'false');
});

test('member since shows the year of createdAt in the desktop sidebar', async ({ page }) => {
  await mockAccount(page, undefined, profile({ createdAt: '2024-05-01T08:00:00.000Z' }));
  await gotoLocale(page, '/account', 'en');
  await expect(page.locator('main aside nav button').first()).toBeVisible();
  const line = page.getByText('Member since 2024');
  if (isDesktop(page)) await expect(line).toBeVisible();
  else await expect(line).toBeHidden();
});

// Needs the API and `E2E_API=1`: the seed catalog is longer than one short page.
test('@api a saved trip far down the catalog still shows on the wishlist', async ({ page }) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  await consent(page);
  const list = await page.context().request.get('/v1/catalog/products?pageSize=60');
  const items = (await list.json()).items as { slug: string }[];
  expect(items.length).toBeGreaterThan(24);
  const last = items[items.length - 1]!.slug;
  await gotoLocale(page, `/wishlist?ids=${last}`, 'en');
  await expect(page.locator(`main ul a[href$="/${last}"]`).first()).toBeVisible();
});
