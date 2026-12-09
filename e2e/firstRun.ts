import { expect, type Page } from '@playwright/test';

/** Skips the first run's starter packs (D-187) and waits for Today. */
export async function skipHeadStart(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: 'Want a head start?' })).toBeVisible();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

/** Completes the first-run layout chooser, skips the starter packs, and waits for Today. */
export async function finishFirstRun(page: Page): Promise<void> {
  await expect(
    page.getByRole('heading', { level: 1, name: 'Welcome to Digital Tickler' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await skipHeadStart(page);
}
