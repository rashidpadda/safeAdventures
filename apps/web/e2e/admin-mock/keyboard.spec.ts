import { expect, test, type Page } from '@playwright/test';
import { gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** U28: every dialog gives the keyboard back, and none starts on the button that does the deed. */
const TOUR = `/admin/products/${(9000).toString(16).padStart(24, '0')}`;
const BOOKING = `/admin/bookings/${'1'.padStart(24, '0')}`;

/** Buttons that change or destroy something: a second Enter must not land on one. */
const DEEDS = /^(Delete|Approve|Reject|Switch off|Refund AED|Close these dates|Stop sales)/;

const DIALOGS: { path: string; tab?: string; opener: RegExp }[] = [
  { path: '/admin/team', opener: /^Invite someone$/ },
  { path: '/admin/team', opener: /^Change role of Test Staff 02$/ },
  { path: '/admin/team', opener: /^Switch off Test Staff 02$/ },
  { path: '/admin/partners', opener: /^Approve Test Travel Company 3$/ },
  { path: '/admin/calendar', opener: /^Close dates$/ },
  { path: '/admin/calendar', opener: /^Guest list$/ },
  { path: '/admin/payments', opener: /^Refund SA-/ },
  { path: '/admin/promos', opener: /^New (promo )?code$/ },
  { path: '/admin/promos', opener: /^Edit TESTFIRST$/ },
  { path: TOUR, opener: /^Delete tour$/ },
  { path: TOUR, tab: 'Pricing', opener: /^Add package$/ },
  { path: TOUR, tab: 'Pricing', opener: /^Add rule$/ },
  { path: TOUR, tab: 'Pricing', opener: /^Add extra$/ },
  { path: TOUR, tab: 'Pricing', opener: /^Edit Test quad bike$/ },
  { path: BOOKING, opener: /^Cancel booking and refund$/ },
  { path: BOOKING, opener: /^Edit pickup$/ },
];

for (const { path, tab, opener } of DIALOGS) {
  test(`${opener.source} on ${path} gives the keyboard back`, async ({ page }) => {
    await signInAsStaff(page);
    await gotoLocale(page, path);
    if (tab) await page.getByRole('tab', { name: tab }).click();
    const button = page.getByRole('button', { name: opener }).first();
    await button.focus();
    await page.keyboard.press('Enter');
    // A dialog, or the side panel that stands in for one on a desktop.
    const panel = page
      .getByRole('dialog')
      .or(page.getByRole('region', { name: /^(Edit TESTFIRST|New promo code)$/ }));
    await expect(panel.first()).toBeVisible();
    const focused = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
    expect(focused).not.toMatch(DEEDS);
    if (await page.getByRole('dialog').count()) await page.keyboard.press('Escape');
    else await panel.getByRole('button', { name: 'Cancel' }).press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(button).toBeFocused();
  });
}

/** The phone's bottom bar never covers what has to be pressed. */
test.describe('at phone width', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  async function expectAboveBar(page: Page, name: string) {
    const button = page.getByRole('button', { name, exact: true });
    await expect(button).toBeInViewport({ ratio: 1 });
    const bar = await page.getByRole('navigation', { name: 'Shortcuts' }).boundingBox();
    const box = await button.boundingBox();
    expect(box && bar && box.y + box.height <= bar.y).toBe(true);
  }

  test('the tour and settings save bars stay above the bottom bar', async ({ page }) => {
    await signInAsStaff(page);
    await gotoLocale(page, TOUR);
    await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Changed');
    await expectAboveBar(page, 'Save');
    page.once('dialog', (question) => void question.accept());
    await gotoLocale(page, '/admin/settings');
    await page.getByRole('textbox', { name: 'Legal name' }).fill('Changed');
    await expectAboveBar(page, 'Save');
  });

  test('the new-code button stays above the bottom bar', async ({ page }) => {
    await signInAsStaff(page);
    await gotoLocale(page, '/admin/promos');
    await expectAboveBar(page, 'New promo code');
  });
});
