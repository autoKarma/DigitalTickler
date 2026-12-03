import { expect, type Page } from '@playwright/test';

/** Completes the first-run layout chooser and waits for Today. */
export async function finishFirstRun(page: Page): Promise<void> {
  await expect(
    page.getByRole('heading', { level: 1, name: 'Welcome to Digital Tickler' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}
