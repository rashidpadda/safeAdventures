import { expect, test } from '@playwright/test';
import { assertTapTargets, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** The phone bottom bar (PHASE2_PLAN, A0), on sample data. */
test.describe('at phone width', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('Today and Bookings move between the screens, and More opens the menu', async ({ page }) => {
    await signInAsStaff(page);
    await gotoLocale(page, '/admin');
    const bar = page.getByRole('navigation', { name: 'Shortcuts' });
    await expect(bar.getByRole('link')).toHaveText(['Today', 'Bookings']);
    await expect(bar.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
    await bar.getByRole('link', { name: 'Bookings' }).click();
    await expect(page).toHaveURL(/\/admin\/bookings$/);
    await expect(bar.getByRole('link', { name: 'Bookings' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await bar.getByRole('button', { name: 'More' }).click();
    const menu = page.getByRole('dialog', { name: 'Admin menu' });
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bar.getByRole('button', { name: 'More' })).toBeFocused();
    await assertTapTargets(page, 'nav[aria-label="Shortcuts"]');
  });

  test('the bar never covers the end of a screen', async ({ page }) => {
    await signInAsStaff(page);
    await gotoLocale(page, '/admin/bookings');
    await expect(page.getByRole('table')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const content = await page.getByRole('main').boundingBox();
    const bar = await page.getByRole('navigation', { name: 'Shortcuts' }).boundingBox();
    expect(Math.round(content!.y + content!.height)).toBeLessThanOrEqual(Math.round(bar!.y));
    expect(Math.round(bar!.y + bar!.height)).toBe(844);
  });
});

test.describe('on a wide screen', () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test('there is no bottom bar', async ({ page }) => {
    await signInAsStaff(page);
    await gotoLocale(page, '/admin');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Shortcuts' })).toHaveCount(0);
  });
});
