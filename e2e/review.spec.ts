import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Day one is Thursday 3 December 2026; the review day is Sunday (the default).
const THURSDAY = '2026-12-03T10:00:00';

/** Writes a one-time card dated `date` with the editor. */
async function addCard(page: Page, title: string, date: string) {
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
  await page.getByRole('radio', { name: 'One-time' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  await page.getByLabel('Date').fill(date);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

async function openOn(page: Page, when: string) {
  await page.clock.setFixedTime(new Date(when));
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

const banner = (page: Page) => page.getByRole('region', { name: 'Weekly review' });

test('weekly review: banner on the review day → Not now → next day → open the review', async ({
  page,
}, testInfo) => {
  await page.clock.setFixedTime(new Date(THURSDAY));
  await page.goto('/');
  await finishFirstRun(page);
  await addCard(page, 'Book the dentist', '2026-12-15');
  await addCard(page, 'Order a gift', '2026-12-22');
  // Not the review day, and no review from before the first open.
  await expect(banner(page)).toHaveCount(0);

  // Sunday: the review is offered.
  await openOn(page, '2026-12-06T09:00:00');
  await expect(banner(page)).toContainText('Weekly review: 2 cards to look over.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'today-review-banner');

  // Not now: hidden for today, with Undo.
  await banner(page).getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByText('Weekly review put off until tomorrow')).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);

  // Monday: still on offer until next Sunday.
  await openOn(page, '2026-12-07T09:00:00');
  await banner(page).getByRole('link', { name: 'Review' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Weekly review' })).toBeVisible();
  await expect(page.getByText('Sunday, December 6')).toBeVisible();
  const nextWeek = page.getByRole('region', { name: 'Next week' });
  const thisMonth = page.getByRole('region', { name: 'This month' });
  await expect(nextWeek.getByRole('button', { name: 'Book the dentist' })).toBeVisible();
  await expect(nextWeek.getByText('Cards left here get a skip.')).toBeVisible();
  await expect(thisMonth.getByRole('button', { name: 'Order a gift' })).toBeVisible();
  await captureScreen(page, testInfo, 'weekly-review');

  // A card opens in the editor.
  await thisMonth.getByRole('button', { name: 'Order a gift' }).click();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Order a gift');
});
