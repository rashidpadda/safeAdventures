import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Seats and closed days, on sample data. */
const panel = (page: Page) => page.getByRole('region', { name: 'Selected day' });
// Read after moving a month on, so it is always ahead of today.
const fifteenth = (page: Page) => page.getByRole('button', { name: /^15 [A-Z][a-z]+: / });
const capacity = (page: Page) =>
  panel(page)
    .getByRole('textbox', { name: /^Capacity/ })
    .first();
const save = (page: Page) => panel(page).getByRole('button', { name: 'Save day' });
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 768;

async function openCalendar(page: Page) {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/calendar');
  await page.getByRole('button', { name: 'Next month' }).click();
  await fifteenth(page).click();
  await expect(capacity(page)).toBeVisible();
}

test('month and week agree on the seats left', async ({ page }) => {
  await openCalendar(page);
  const label = (await fifteenth(page).locator('.sr-only').textContent()) ?? '';
  const left = /: (.+)$/.exec(label)?.[1] ?? '';
  expect(left).toMatch(/seats? left, \d+ cars? left/);
  if (!isPhone(page)) {
    await page.getByRole('tab', { name: 'Week' }).click();
    await expect(page.getByRole('button', { name: / 15 [A-Z][a-z]+ / })).toContainText(left);
    await assertNoOverflow(page, 'calendar week');
    await page.getByRole('tab', { name: 'Month' }).click();
  }
  await assertNoOverflow(page, 'calendar month');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
});

test('capacity is changed, but never below the seats taken', async ({ page }) => {
  await openCalendar(page);
  await capacity(page).fill('0');
  await save(page).click();
  await expect(panel(page).getByRole('alert')).toContainText('seats already taken');
  await capacity(page).fill('2.5');
  await save(page).click();
  await expect(capacity(page)).toHaveAttribute('aria-invalid', 'true');
  await capacity(page).fill('900');
  await save(page).click();
  await expect(panel(page)).toContainText('of 900');
  await expect(capacity(page)).toHaveValue('900');
  // Saving must not throw the keyboard off the button that was used.
  await expect(save(page)).toBeFocused();
});

test('stopping sales closes the day on the grid', async ({ page }) => {
  await openCalendar(page);
  await panel(page).getByRole('checkbox', { name: 'Stop online sales this day' }).check();
  await panel(page).getByRole('textbox', { name: 'Note for drivers' }).fill('Leave early.');
  await save(page).click();
  // Closing asks first, and says who is booked.
  const confirm = page.getByRole('dialog', { name: 'Stop online sales this day?' });
  await expect(confirm).toContainText(/booked guests? (is|are) on these days/);
  // The question names the day and the tour it is about.
  await expect(confirm).toContainText(/15 [A-Z][a-z]+ \d{4}, Test Evening Safari/);
  await confirm.getByRole('button', { name: 'Keep it open' }).click();
  await expect(save(page)).toBeFocused();
  await save(page).click();
  await confirm.getByRole('button', { name: 'Stop sales' }).click();
  await expect(fifteenth(page)).toHaveAccessibleName(/: Closed$/);
});

test('typed changes are not lost by choosing another day', async ({ page }) => {
  await openCalendar(page);
  await capacity(page).fill('77');
  page.once('dialog', (question) => void question.dismiss());
  await page.getByRole('button', { name: /^16 [A-Z][a-z]+: / }).click();
  await expect(capacity(page)).toHaveValue('77');
});

test('the calendar needs the catalogue permission', async ({ page }) => {
  await signInAsStaff(page, undefined, 'finance');
  await gotoLocale(page, '/admin/calendar');
  await expect(page.getByText('No access')).toBeVisible();
});

test('closing dates says who is booked, asks, and cancels nothing', async ({ page }) => {
  await openCalendar(page);
  await page.getByRole('button', { name: 'Close dates' }).click();
  const dialog = page.getByRole('dialog', { name: 'Close dates' });
  const next = dialog.getByRole('button', { name: 'Check bookings' });
  await next.click();
  await expect(dialog.getByRole('textbox', { name: 'Reason' })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await dialog.getByRole('textbox', { name: 'Reason' }).fill('Sandstorm');
  await next.click();
  await expect(dialog).toContainText(/\d+ booked guests are on these days/);
  await expect(dialog.getByRole('listitem').first()).toContainText('SA-TEST');
  await dialog.getByRole('button', { name: 'Close these dates' }).click();
  await expect(dialog).toContainText('1 day is closed.');
  await expect(dialog.getByRole('listitem').first()).toContainText('SA-TEST');
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(fifteenth(page)).toHaveAccessibleName(/: Closed$/);
  await expect(panel(page)).toContainText('Sandstorm');
  await expect(panel(page)).toContainText(/[1-9]\d* booked of/);
});

test('the guest list of a day is shown by departure', async ({ page }) => {
  await openCalendar(page);
  await panel(page).getByRole('button', { name: 'Guest list' }).click();
  const dialog = page.getByRole('dialog', { name: /Guest list/ });
  await expect(dialog.getByRole('heading', { name: /14:30/ }).first()).toBeVisible();
  await expect(dialog).toContainText('Test Guest 01');
  await expect(dialog).toContainText('Test Hotel');
  await assertNoOverflow(page, 'guest list');
});

test('a phone shows a strip of days and the departures of one', async ({ page }) => {
  await openCalendar(page);
  const strip = page.getByRole('list', { name: 'Days' });
  if (!isPhone(page)) {
    await expect(strip).toHaveCount(0);
    return;
  }
  await expect(page.getByRole('tab', { name: 'Month' })).toHaveCount(0);
  await expect(strip.getByRole('listitem').first()).toBeVisible();
  await expect(fifteenth(page)).toBeInViewport();
  await expect(panel(page).getByRole('meter').first()).toBeVisible();
  await page.getByRole('button', { name: 'Month view' }).click();
  await expect(strip).toHaveCount(0);
  await expect(fifteenth(page)).toBeVisible();
  await assertNoOverflow(page, 'calendar phone month');
  await page.getByRole('button', { name: 'Day view' }).click();
  await expect(strip).toBeVisible();
  await assertNoOverflow(page, 'calendar phone');
});

test('the closing step restates dates and tours; wrong boxes take the focus', async ({ page }) => {
  await openCalendar(page);
  await page.getByRole('button', { name: 'Close dates' }).click();
  const dialog = page.getByRole('dialog', { name: 'Close dates' });
  const reason = dialog.getByRole('textbox', { name: 'Reason' });
  const from = await dialog.getByLabel('From', { exact: true }).inputValue();
  await dialog.getByLabel('To', { exact: true }).fill('2029-12-31');
  await reason.fill('Sandstorm');
  await reason.press('Enter');
  await expect(dialog).toContainText('at most 366 days');
  await expect(dialog.getByLabel('To', { exact: true })).toBeFocused();
  await dialog.getByLabel('To', { exact: true }).fill(from);
  await dialog.getByRole('combobox', { name: 'Which tours' }).selectOption('all');
  await reason.press('Enter');
  await expect(dialog).toContainText(/15 [A-Z][a-z]+ \d{4} · All tours/);
  // One guest is worded in the singular; "91 booked guests" is not one guest.
  await expect(dialog).not.toContainText(/(?<!\d)1 booked guests/);
});

test('the day says how much of it is booked, seats and cars apart', async ({ page }) => {
  await openCalendar(page);
  await expect(panel(page)).toContainText(/\d+ of \d+ seats booked · \d+ of \d+ cars booked/);
});

test('pressing Enter twice never closes dates past the list of bookings', async ({ page }) => {
  await openCalendar(page);
  await page.getByRole('button', { name: 'Close dates' }).click();
  const dialog = page.getByRole('dialog', { name: 'Close dates' });
  await dialog.getByRole('textbox', { name: 'Reason' }).fill('Sandstorm');
  await dialog.getByRole('button', { name: 'Check bookings' }).focus();
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('button', { name: 'Back' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('button', { name: 'Check bookings' })).toBeVisible();
  await expect(dialog).not.toContainText('is closed');
});

test('a day that has passed is shown, not changed', async ({ page }) => {
  await openCalendar(page);
  await page.getByRole('button', { name: 'Previous month' }).click();
  await page.getByRole('button', { name: 'Previous month' }).click();
  await fifteenth(page).click();
  await expect(panel(page)).toContainText('This day has passed');
  await expect(capacity(page)).toBeDisabled();
  await expect(panel(page).getByRole('checkbox')).toBeDisabled();
  await expect(save(page)).toHaveCount(0);
  await expect(panel(page).getByRole('button', { name: 'Guest list' })).toBeEnabled();
  // Closing starts from today at the earliest, and will not take an earlier day.
  await page.getByRole('button', { name: 'Close dates' }).click();
  const dialog = page.getByRole('dialog', { name: 'Close dates' });
  const from = dialog.getByLabel('From', { exact: true });
  const today = await from.getAttribute('min');
  await expect(from).toHaveValue(today ?? '');
  await from.fill('2020-01-01');
  await dialog.getByRole('textbox', { name: 'Reason' }).fill('Sandstorm');
  await dialog.getByRole('button', { name: 'Check bookings' }).click();
  await expect(dialog).toContainText('Past days cannot be closed');
});
