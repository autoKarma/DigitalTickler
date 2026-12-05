import { expect, test, type Page } from '@playwright/test';
import { carryTo } from './drag';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

/** Files a card that repeats every Saturday, starting Saturday, Dec 5. */
async function fileSaturdayCard(page: Page, title: string) {
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  await page.getByRole('radio', { name: 'Recurring' }).click();
  const repeats = page.getByRole('combobox', { name: 'Repeats' });
  await repeats.selectOption({ label: 'Custom…' });
  await page.getByRole('button', { name: 'Saturday', exact: true }).click();
  await page.getByRole('button', { name: 'Thursday', exact: true }).click();
  await page.getByLabel('Start on').fill('2026-12-05');
  await expect(page.getByText('Weekly on Sat, starting Sat, Dec 5')).toBeVisible();
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
}

async function openFolder(page: Page, name: string) {
  const dialog = page.getByRole('dialog', { name: 'Card box' });
  // A tap right after letting go of a dragged card is ignored on purpose (D-083): tap again.
  await expect(async () => {
    if (!(await dialog.isVisible())) {
      await page
        .getByRole('banner')
        .getByRole('button', { name: /^Card box/ })
        .click();
    }
    await expect(dialog).toBeVisible({ timeout: 500 });
  }).toPass();
  await dialog.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

const table = (page: Page) => page.getByRole('list', { name: 'Today’s cards' });

test('a repeating card is pulled from Saturday to today and done there (D-102)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await fileSaturdayCard(page, 'Water the plants');

  await openFolder(page, 'Saturday');
  await page.getByRole('button', { name: 'Move: Water the plants' }).click();
  const menu = page.getByRole('dialog', { name: 'Pull “Water the plants” to…' });
  await expect(menu.getByText('Tap an earlier day.')).toBeVisible();
  await expect(menu.getByRole('button', { name: /^File in/ })).toHaveText(['Thursday', 'Friday']);
  await expect(menu.getByRole('button', { name: 'Pick a date…' })).toHaveCount(0);
  await captureScreen(page, testInfo, 'pull-menu', false);
  await menu.getByRole('button', { name: 'File in Thursday' }).click();
  await expect(page.getByText('Pulled “Water the plants” → Thursday')).toBeVisible();
  await expect(page.getByText('No cards behind Saturday.')).toBeVisible();

  await page.getByRole('link', { name: 'Today' }).click();
  const card = table(page).getByRole('article', { name: 'Water the plants' });
  await expect(card.getByText('From Sat', { exact: true })).toBeVisible();
  await captureScreen(page, testInfo, 'today-pulled');

  await page.getByRole('button', { name: 'Done: Water the plants' }).click();
  await expect(card).toHaveCount(0);
  // It moves on to next Saturday, in Next week.
  await openFolder(page, 'Next week');
  await expect(page.getByRole('heading', { name: 'Water the plants' })).toBeVisible();
});

test('a repeating card is dragged from Saturday onto Friday, and left unmarked it goes back (D-102)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await fileSaturdayCard(page, 'Water the plants');

  await openFolder(page, 'Saturday');
  const { menu, drop } = await carryTo(page, 'Water the plants', 'Friday');
  await expect(menu.getByRole('heading', { name: 'Pull “Water the plants” to…' })).toBeVisible();
  await expect(menu.getByRole('button', { name: 'File in Sunday' })).toHaveCount(0);
  await captureScreen(page, testInfo, 'pull-drag', false);
  await drop();
  await expect(page.getByText('Pulled “Water the plants” → Friday')).toBeVisible();

  await openFolder(page, 'Friday');
  await expect(page.getByText('From Sat', { exact: true })).toBeVisible();
  await captureScreen(page, testInfo, 'folder-pulled');

  // Friday comes and goes unmarked: on Saturday it is back on Saturday, with no skip.
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  await page.goto('/');
  await expect(table(page).getByRole('article', { name: 'Water the plants' })).toBeVisible();
  await expect(page.getByText('From Sat', { exact: true })).toHaveCount(0);
});

test('pulled to today, then moved past its usual day: a striped, temporary skip (D-091, D-132)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await fileSaturdayCard(page, 'Water the plants');
  await openFolder(page, 'Saturday');
  await page.getByRole('button', { name: 'Move: Water the plants' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'File in Thursday' }).click();
  await page.getByRole('link', { name: 'Today' }).click();

  // Moved on to Sunday: after Saturday, before next Saturday.
  const { drop } = await carryTo(page, 'Water the plants', 'Sunday');
  await drop();
  await expect(table(page).getByRole('article', { name: 'Water the plants' })).toHaveCount(0);

  // On Saturday the skip shows, striped: done on Sunday it still counts as Saturday's.
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  await page.goto('/');
  await openFolder(page, 'Sunday');
  const card = page.getByRole('article', { name: 'Water the plants' });
  await expect(card.locator('[data-state="skippedForNow"]')).toHaveCount(1);
  await captureScreen(page, testInfo, 'skipped-for-now');
  await page.getByRole('button', { name: 'Done: Water the plants' }).click();
  await expect(page.getByText('No cards behind Sunday.')).toBeVisible();
});
