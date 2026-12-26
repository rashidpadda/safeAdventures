import { expect, test, type Page } from '@playwright/test';
import { gotoLocale } from './helpers';
import { makeTour, SLOT } from './live-tour';

/**
 * The calendar against the real API (BACKEND_PLAN B50). Needs it running with `MONGO_MEMORY=true`,
 * whose seeded admin is the development default, and `E2E_API=1`. The test makes its own tour:
 * closing or capping a seeded one would stop other specs' checkouts.
 */
const panel = (page: Page) => page.getByRole('region', { name: 'Selected day' });

/** The 15th of next month: always ahead, and inside the booking horizon. */
function nextFifteenth(): string {
  const today = new Date(Date.now() + 4 * 3_600_000);
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 15))
    .toISOString()
    .slice(0, 10);
}

async function isBookable(page: Page, tour: { id: string; variantId: string }, adults: number) {
  const reply = await page.context().request.post('/v1/pricing/quote', {
    data: {
      productId: tour.id,
      variantId: tour.variantId,
      date: nextFifteenth(),
      slot: SLOT,
      pax: { adult: adults, child: 0, infant: 0 },
      addons: [],
    },
  });
  return (await reply.json()).availability.bookable as boolean;
}

test.describe('@api the calendar on the real API', () => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 1024, 'the month grid, from tablet up');

  test('capacity, a partner hold and a stopped day reach the shop', async ({ page }) => {
    await page
      .context()
      .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
    const tour = await makeTour(page);
    await gotoLocale(page, '/admin/calendar');
    await page.getByRole('combobox', { name: 'Tour' }).selectOption({ label: tour.title });
    await page.getByRole('button', { name: 'Next month' }).click();
    const fifteenth = page.getByRole('button', { name: /^15 [A-Z][a-z]+: / });
    await fifteenth.click();

    const save = panel(page).getByRole('button', { name: 'Save day' });
    await panel(page)
      .getByRole('textbox', { name: /^Capacity/ })
      .fill('12');
    await panel(page)
      .getByRole('textbox', { name: /^Held for partners/ })
      .fill('2');
    await save.click();
    await expect(panel(page)).toContainText('0 booked of 12 seats');
    await expect.poll(() => isBookable(page, tour, 10)).toBe(true);
    expect(await isBookable(page, tour, 11)).toBe(false);

    await panel(page).getByRole('checkbox', { name: 'Stop online sales this day' }).check();
    await save.click();
    const confirm = page.getByRole('dialog', { name: 'Stop online sales this day?' });
    await confirm.getByRole('button', { name: 'Stop sales' }).click();
    await expect(fifteenth).toHaveAccessibleName(/: Closed$/);
    expect(await isBookable(page, tour, 1)).toBe(false);
    expect((await page.context().request.delete(tour.path)).ok()).toBe(true);
  });
});
