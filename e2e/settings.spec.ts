import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await finishFirstRun(page);
});

async function addDailyCard(page: Page, title: string) {
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'Daily' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss' }).click();
}

const openSettings = async (page: Page) => {
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
};

const openToday = async (page: Page) => {
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
};

const todayCard = (page: Page, title: string) =>
  page.getByRole('list', { name: 'Today’s cards' }).getByRole('article', { name: title });

test('Settings is one page with a section per area (parts 7.3a, 7.3b, 9.4, 10.3, 11.5)', async ({
  page,
}, testInfo) => {
  await openSettings(page);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'Card box layout',
    'Today',
    'Cards',
    'Card types',
    'Tab colors',
    'Calendar',
    'Nudges',
    'Metrics',
    'Starter packs',
    'Backup',
  ]);
  await captureScreen(page, testInfo, 'settings');
});

test('fewer cards on one screen makes the cards on Today bigger', async ({ page }) => {
  await addDailyCard(page, 'Make the bed');
  await openToday(page);
  const before = await todayCard(page, 'Make the bed').boundingBox();

  await openSettings(page);
  const stepper = page.getByRole('group', { name: 'Cards on one screen' });
  await expect(stepper).toContainText('8 cards');
  for (let i = 0; i < 4; i += 1) {
    await stepper.getByRole('button', { name: /^Fewer/ }).click();
  }
  await expect(stepper).toContainText('4 cards');
  await expect(stepper.getByRole('button', { name: /^Fewer/ })).toBeDisabled();

  await openToday(page);
  const after = await todayCard(page, 'Make the bed').boundingBox();
  expect(after?.width).toBeGreaterThan(before?.width ?? Infinity);
});

test('the card text size slider scales the sample card and the cards on Today', async ({
  page,
}, testInfo) => {
  await addDailyCard(page, 'Make the bed');
  await openToday(page);
  const title = todayCard(page, 'Make the bed').getByRole('heading', { name: 'Make the bed' });
  const fontSize = () => title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const before = await fontSize();

  await openSettings(page);
  const slider = page.getByRole('slider', { name: 'Text size on cards' });
  await slider.fill('1.5');
  await expect(page.getByText('150%')).toBeVisible();
  const sample = page.getByRole('figure', { name: 'Sample card' });
  await sample.scrollIntoViewIfNeeded();
  await captureScreen(page, testInfo, 'settings-text-size');

  await openToday(page);
  expect(await fontSize()).toBeCloseTo(before * 1.5, 0);
});

test('a week starting on Monday puts Monday at the front of the card box', async ({ page }) => {
  await openSettings(page);
  await page.getByRole('combobox', { name: 'Week starts on' }).selectOption('Monday');
  await page.getByRole('checkbox', { name: /A tab for each month/ }).check();

  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Card box/ })
    .click();
  const box = page.getByRole('dialog', { name: 'Card box' }).getByRole('group', {
    name: 'Card box',
  });
  await expect(box.getByRole('button').first()).toHaveAccessibleName(/^Monday/);
  await expect(box.getByRole('button', { name: /^January/ })).toBeVisible();
});

test('routine cards with their own text size: a note offers the card text size (D-148)', async ({
  page,
}, testInfo) => {
  await openSettings(page);
  const routineSize = page.getByRole('combobox', { name: 'Text size on routine cards' });
  await expect(routineSize).toHaveValue('asCards');
  await routineSize.selectOption('Large');

  await page.getByRole('slider', { name: 'Text size on cards' }).fill('1.25');
  const note = page.getByText('Routine cards keep their own text size (large).');
  await expect(note).toBeVisible();
  await note.evaluate((el) => {
    el.scrollIntoView({ block: 'center' });
  });
  await captureScreen(page, testInfo, 'settings-routine-note', false);

  await page.getByRole('button', { name: 'Use card text size for routines too' }).click();
  await expect(note).toBeHidden();
  await expect(routineSize).toHaveValue('asCards');
});
