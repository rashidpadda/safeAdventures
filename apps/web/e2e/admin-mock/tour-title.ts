import type { Page } from '@playwright/test';

/** From desktop width the tour sits beside the list, whose heading is the page's `h1`. */
export const isBesideList = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1440;

/** The open tour's name, at whichever level it has at this width. */
export const tourTitle = (page: Page) =>
  page.getByRole('heading', { level: isBesideList(page) ? 2 : 1 }).first();
