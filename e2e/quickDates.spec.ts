import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.goto('/');
  await finishFirstRun(page);
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
});

const chips = (page: Page) => page.getByRole('group', { name: 'Quick file' });

test('file a card with a quick date chip, straight from typing the title (D-103)', async ({
  page,
}, testInfo) => {
  const title = page.getByRole('textbox', { name: 'Title' });
  await expect(title).toBeFocused();
  await title.fill('Call the dentist');
  await expect(chips(page).getByRole('button')).toHaveText([
    'Today',
    'Tomorrow',
    'Next week',
    'Next month',
    '',
  ]);
  await expect(chips(page).getByRole('button').last()).toHaveAccessibleName('Pick a day…');
  // The chips ride with the File bar, in view without scrolling.
  await expect(chips(page)).toBeInViewport();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'card-editor-chips');

  await chips(page).getByRole('button', { name: 'Tomorrow' }).click();
  await expect(page.getByText('Filed “Call the dentist”')).toBeVisible();
  // A new blank card is ready, and the title keeps the focus (the keyboard stays up).
  await expect(title).toHaveValue('');
  await expect(title).toBeFocused();

  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('list', { name: 'Today’s cards' })).toHaveCount(0);
});

test('Pick a day… goes to the date picker; Repeats goes to the schedule', async ({
  page,
}, testInfo) => {
  await page.getByRole('textbox', { name: 'Title' }).fill('Dentist');
  await chips(page).getByRole('button', { name: 'Pick a day…' }).click();
  const date = page.getByLabel('Date');
  await expect(date).toBeFocused();
  await expect(date).toBeInViewport();

  await page.getByRole('radio', { name: 'Recurring' }).click();
  await expect(chips(page)).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Title' }).click();
  await page.getByRole('button', { name: 'Repeats' }).click();
  const repeats = page.getByRole('combobox', { name: 'Repeats' });
  await expect(repeats).toBeFocused();
  await expect(repeats).toBeInViewport();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'card-editor-repeats-button');
});
