import { expect, type Page } from '@playwright/test';

/** Cards/Zones in the top bar, then its Cards half: the list of every card (part 8.1). */
export async function openCards(page: Page) {
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Cards/Zones' })
    .click();
  await page.getByRole('link', { name: 'Cards Every card, to find and change' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cards' })).toBeVisible();
}
