import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
});

const TODAY = '2026-12-03';

async function addCards(page: Page, type: 'Daily' | 'One-time', titles: string[]) {
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
  await page.getByRole('radio', { name: type }).click();
  for (const title of titles) {
    await page.getByRole('textbox', { name: 'Title' }).fill(title);
    if (type !== 'Daily') await page.getByLabel('Date').fill(TODAY);
    await page.getByRole('button', { name: 'File', exact: true }).click();
    await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
  }
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

const cardTitles = (page: Page) =>
  page.getByRole('list', { name: 'Today’s cards' }).getByRole('article').getByRole('heading');
const toast = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text });
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finished today' });

test('put back a card completed by mistake and one skipped by mistake (D-100)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await addCards(page, 'Daily', ['Make the bed', 'Water plants']);
  await addCards(page, 'One-time', ['Call mom', 'Pay rent']);
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // Oops: done instead of skipped, and a one-time card skipped to next week.
  await page.getByRole('button', { name: 'Done: Water plants' }).click();
  await page.getByRole('button', { name: 'Done: Make the bed' }).click();
  await page.getByRole('button', { name: 'Skip: Call mom' }).click();
  await page.getByRole('button', { name: /Next week/ }).click();
  await expect(page.getByText(/Skipped “Call mom” →/)).toBeVisible();
  await toast(page, 'Skipped “Call mom”').getByRole('button', { name: 'Dismiss' }).click();
  await expect(cardTitles(page)).toHaveText(['Pay rent']);
  const skippedPile = page.getByRole('button', { name: '1 skipped: show what’s finished today' });
  await expect(skippedPile).toBeVisible();
  await expect(
    page.getByRole('button', { name: '2 done: show what’s finished today' }),
  ).toBeVisible();
  await expect(toast(page, 'Skipped “Call mom”')).toHaveCount(0);
  await captureScreen(page, testInfo, 'today-piles');

  // The toast is long gone: reopen the app, then put the cards back from the sheet.
  await page.reload();
  await page.getByRole('button', { name: '2 done: show what’s finished today' }).click();
  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page).getByRole('region', { name: 'Done' }).getByRole('img')).toHaveCount(2);
  await expect(
    sheet(page).getByRole('region', { name: 'Skipped' }).getByRole('img', { name: 'Call mom' }),
  ).toBeVisible();
  await captureScreen(page, testInfo, 'finished-today-sheet');

  await sheet(page).getByRole('button', { name: 'Put “Water plants” back on Today' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByText('Back on Today: “Water plants”')).toBeVisible();
  await expect(cardTitles(page)).toHaveText(['Water plants', 'Pay rent']);

  await page.getByRole('button', { name: '1 skipped: show what’s finished today' }).click();
  await sheet(page).getByRole('button', { name: 'Put “Call mom” back on Today' }).click();
  // Cards made at the same (fixed) moment are ordered by id, so compare without order.
  await expect
    .poll(async () => (await cardTitles(page).allTextContents()).sort())
    .toEqual(['Call mom', 'Pay rent', 'Water plants']);
  await expect(page.getByRole('region', { name: 'Skipped today' })).toHaveCount(0);

  // Undo puts it back on its pile.
  await toast(page, 'Back on Today: “Call mom”').getByRole('button', { name: 'Undo' }).click();
  await expect(cardTitles(page)).toHaveText(['Water plants', 'Pay rent']);
  await expect(skippedPile).toBeVisible();

  // Escape closes the sheet.
  await skippedPile.click();
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toHaveCount(0);
});
