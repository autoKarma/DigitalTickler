import { expect, test, type Page } from '@playwright/test';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

async function openBox(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Card box' });
  await expect(async () => {
    if (!(await dialog.isVisible())) {
      await page
        .getByRole('banner')
        .getByRole('button', { name: /^Card box/ })
        .click();
    }
    await expect(dialog).toBeVisible({ timeout: 500 });
  }).toPass();
  return dialog.getByRole('group', { name: 'Card box' });
}

async function openFolder(page: Page, name: string) {
  const box = await openBox(page);
  await box.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

const folderCards = (page: Page) =>
  page.getByRole('list', { name: /^Cards behind/ }).getByRole('article');

test('Daily / Weekly / Monthly: choose it, write each type, see them behind their tabs (part 10.2b)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await page.getByText('Daily / Weekly / Monthly').click();
  await expect(page.getByRole('radio', { name: /Daily \/ Weekly \/ Monthly/ })).toBeChecked();
  await captureScreen(page, testInfo, 'first-run-broad');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();

  await page.getByRole('link', { name: 'New card' }).click();
  const types = page.getByRole('radiogroup', { name: 'Card type' });
  await expect(types.getByRole('radio').first()).toHaveAccessibleName('Daily');
  await expect(types.getByRole('radio').nth(1)).toHaveAccessibleName('Weekly');
  await expect(types.getByRole('radio').nth(2)).toHaveAccessibleName('Monthly');
  await expect(types.getByRole('radio').nth(3)).toHaveAccessibleName('One-time');
  const title = page.getByRole('textbox', { name: 'Title' });
  const chips = page.getByRole('group', { name: 'Quick file' });
  // No Tomorrow, Next week or Next month here; a one-time card can still pick a day.
  await expect(chips.getByRole('button')).toHaveText(['Today', 'Daily', 'Weekly', 'Monthly', '']);
  await expect(chips.getByRole('button', { name: 'Pick a day…' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Repeats' })).toHaveCount(0);

  // The Weekly chip makes a Weekly card with no set day.
  await title.fill('Water the plants');
  await chips.getByRole('button', { name: 'Weekly' }).click();
  await expect(page.getByText('Filed “Water the plants”')).toBeVisible();

  // A Monthly card on the first Friday.
  await types.getByRole('radio', { name: 'Monthly' }).click();
  await title.fill('Pay the bills');
  await page.getByRole('button', { name: 'Set a day (optional)' }).click();
  await page.getByRole('combobox', { name: 'On' }).selectOption('nthWeekday');
  await page.getByRole('combobox', { name: 'Day' }).selectOption({ label: 'Friday' });
  await expect(page.getByText(/comes to Today by itself on its day/)).toBeVisible();
  await captureScreen(page, testInfo, 'editor-broad-monthly');
  await chips.getByRole('button', { name: 'Monthly' }).click();
  await expect(page.getByText('Filed “Pay the bills”')).toBeVisible();

  // Today: a one-time card for today.
  await types.getByRole('radio', { name: 'One-time' }).click();
  await title.fill('Call the plumber');
  await chips.getByRole('button', { name: 'Today' }).click();
  await expect(page.getByText('Filed “Call the plumber”')).toBeVisible();

  const box = await openBox(page);
  await expect(box.getByRole('button')).toHaveText(
    ['Daily', 'Weekly', 'Monthly', 'Someday', 'Archive'].map((name) => new RegExp(name)),
  );
  await captureScreen(page, testInfo, 'card-box-broad');
  await page.keyboard.press('Escape');

  await openFolder(page, 'Weekly');
  await expect(folderCards(page)).toHaveCount(1);
  await expect(folderCards(page).first()).toContainText('Water the plants');
  await captureScreen(page, testInfo, 'folder-broad-weekly');
  await openFolder(page, 'Monthly');
  await expect(folderCards(page)).toHaveCount(1);
  await expect(folderCards(page).first()).toContainText('Pay the bills');
});
