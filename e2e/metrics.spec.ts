import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Day one is Thursday 3 December 2026.
const THURSDAY = '2026-12-03T10:00:00';

async function addDaily(page: Page, title: string) {
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'Daily' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

const onTable = (page: Page, title: string) =>
  page.getByRole('list', { name: 'Today’s cards' }).getByRole('article', { name: title });

const strip = (page: Page, title: string) => onTable(page, title).getByRole('img');

const squares = (page: Page, title: string) =>
  strip(page, title)
    .locator('[data-state]')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-state')));

test('the metrics strip fills in day by day (WL 7.5)', async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date(THURSDAY));
  await page.goto('/');
  await finishFirstRun(page);
  await addDaily(page, 'Make the bed');
  await addDaily(page, 'Stretch');

  // A new card: today's square waits, and nothing is counted yet.
  await expect(strip(page, 'Make the bed')).toHaveAccessibleName('0 done, 0 skipped, this month');
  await expect.poll(() => squares(page, 'Make the bed')).toEqual(['today']);
  await expect(strip(page, 'Make the bed')).toContainText('–');

  await page.getByRole('button', { name: 'Done: Make the bed' }).click();
  await expect(page.getByText('Done: “Make the bed”')).toBeVisible();
  await page.getByRole('button', { name: 'Skip: Stretch' }).click();
  await expect(page.getByText('Skipped “Stretch”')).toBeVisible();

  // Friday: yesterday's answers are squares, today's waits.
  await page.clock.setFixedTime(new Date('2026-12-04T08:00:00'));
  await page.reload();
  await expect(strip(page, 'Make the bed')).toHaveAccessibleName('1 done, 0 skipped, this month');
  await expect.poll(() => squares(page, 'Make the bed')).toEqual(['completed', 'today']);
  await expect(strip(page, 'Make the bed')).toContainText('1/1');
  await expect(strip(page, 'Stretch')).toHaveAccessibleName('0 done, 1 skipped, this month');
  await expect.poll(() => squares(page, 'Stretch')).toEqual(['skipped', 'today']);
  await expect(strip(page, 'Stretch')).toContainText('0/1');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'today-metrics');

  // The strip is on the card in the editor too.
  await onTable(page, 'Make the bed').getByRole('button', { name: 'Edit Make the bed' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
  await expect(page.getByRole('img', { name: '1 done, 0 skipped, this month' })).toBeVisible();
  await captureScreen(page, testInfo, 'card-editor-metrics');
});

test('a new month starts the counts afresh', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-30T10:00:00'));
  await page.goto('/');
  await finishFirstRun(page);
  await addDaily(page, 'Make the bed');
  await page.getByRole('button', { name: 'Done: Make the bed' }).click();
  await expect(page.getByText('Done: “Make the bed”')).toBeVisible();

  await page.clock.setFixedTime(new Date('2026-12-31T10:00:00'));
  await page.reload();
  await expect.poll(() => squares(page, 'Make the bed')).toEqual(['completed', 'today']);

  await page.clock.setFixedTime(new Date('2027-01-01T10:00:00'));
  await page.reload();
  // December 31 went by unmarked; January starts with just today.
  await expect(strip(page, 'Make the bed')).toHaveAccessibleName('0 done, 0 skipped, this month');
  await expect.poll(() => squares(page, 'Make the bed')).toEqual(['today']);
});

const editorStrip = (page: Page) => page.getByRole('button', { name: /^Metrics settings/ });
const metricsPanel = (page: Page) => page.getByRole('region', { name: 'Metrics for this card' });

test('tapping the strip in the editor sets up that card’s metrics (D-096)', async ({
  page,
}, testInfo) => {
  await page.clock.setFixedTime(new Date(THURSDAY));
  await page.goto('/');
  await finishFirstRun(page);
  await addDaily(page, 'Make the bed');
  await addDaily(page, 'Stretch');
  await page.getByRole('button', { name: 'Done: Make the bed' }).click();
  await expect(page.getByText('Done: “Make the bed”')).toBeVisible();
  await page.getByRole('button', { name: 'Done: Stretch' }).click();
  await expect(page.getByText('Done: “Stretch”')).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-12-04T08:00:00'));
  await page.reload();

  await onTable(page, 'Make the bed').getByRole('button', { name: 'Edit Make the bed' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
  await editorStrip(page).click();
  const panel = metricsPanel(page);
  await expect(panel).toBeVisible();
  await panel.getByRole('combobox', { name: 'Show the numbers as' }).selectOption('percent');
  await panel
    .getByRole('group', { name: 'Done squares' })
    .getByRole('radio', { name: 'Sage' })
    .check({ force: true });
  // The strip previews the changes at once.
  await expect(editorStrip(page)).toContainText('100%');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'card-metrics-settings');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved “Make the bed”')).toBeVisible();

  // Only this card changed.
  await expect(strip(page, 'Make the bed')).toContainText('100%');
  await expect(strip(page, 'Stretch')).toContainText('1/1');
  const color = await strip(page, 'Make the bed')
    .locator('[data-state="completed"]')
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(color).toBe('rgb(156, 196, 154)');

  // Reset now starts the counts again from today, once saved.
  await onTable(page, 'Make the bed').getByRole('button', { name: 'Edit Make the bed' }).click();
  await editorStrip(page).click();
  await metricsPanel(page).getByRole('button', { name: 'Reset now' }).click();
  await expect(metricsPanel(page)).toContainText(
    'The counts start again from today when you save.',
  );
  await page.getByRole('button', { name: 'Save' }).click();
  // The first save's toast may still be leaving.
  await expect(page.getByText('Saved “Make the bed”').last()).toBeVisible();
  await expect.poll(() => squares(page, 'Make the bed')).toEqual(['today']);
  await expect(strip(page, 'Make the bed')).toContainText('–');
});

test('the global metrics settings change every card', async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date(THURSDAY));
  await page.goto('/');
  await finishFirstRun(page);
  await addDaily(page, 'Make the bed');
  await page.getByRole('button', { name: 'Done: Make the bed' }).click();
  await expect(page.getByText('Done: “Make the bed”')).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-12-04T08:00:00'));
  await page.reload();

  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Settings' }).click();
  const section = page.getByRole('region', { name: 'Metrics' });
  await section.getByRole('combobox', { name: 'Show the numbers as' }).selectOption('percent');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'settings-metrics');
  await nav.getByRole('link', { name: 'Today' }).click();
  await expect(strip(page, 'Make the bed')).toContainText('100%');

  await nav.getByRole('link', { name: 'Settings' }).click();
  await section.getByRole('checkbox', { name: /Show metrics on cards/ }).uncheck();
  await nav.getByRole('link', { name: 'Today' }).click();
  await expect(onTable(page, 'Make the bed')).toBeVisible();
  await expect(strip(page, 'Make the bed')).toHaveCount(0);
});
