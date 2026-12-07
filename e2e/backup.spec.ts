import { readFile, writeFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await finishFirstRun(page);
});

async function addCard(page: Page, title: string) {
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

/**
 * Opens Today and waits until exactly these cards are on the table, in any order (the
 * fixed clock gives cards made in one test the same time, so their order is by id).
 */
const expectToday = async (page: Page, titles: string[]) => {
  await page.getByRole('link', { name: 'Today' }).click();
  const headings = page.getByRole('list', { name: 'Today’s cards' }).getByRole('heading');
  await expect(headings).toHaveCount(titles.length);
  for (const title of titles) await expect(headings.filter({ hasText: title })).toHaveCount(1);
};

test('export a backup, then import it in place of later changes, with Undo (part 7.3c)', async ({
  page,
}, testInfo) => {
  await addCard(page, 'Make the bed');
  await openSettings(page);
  const backup = page.getByRole('region', { name: 'Backup' });
  await expect(backup).toContainText('Not exported yet.');

  const download = page.waitForEvent('download');
  await backup.getByRole('button', { name: 'Export my data' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('digital-tickler-backup-2026-12-03.json');
  const path = testInfo.outputPath('backup.json');
  await file.saveAs(path);
  const json = JSON.parse(await readFile(path, 'utf8')) as { app: string };
  expect(json.app).toBe('digital-tickler');
  await expect(backup).toContainText('Last exported Dec 3, 2026.');
  await backup.scrollIntoViewIfNeeded();
  await captureScreen(page, testInfo, 'settings-backup', false);

  // A change after the backup, which the import will replace.
  await addCard(page, 'Water the plants');
  await expectToday(page, ['Make the bed', 'Water the plants']);

  await openSettings(page);
  await page.getByLabel('Backup file').setInputFiles(path);
  const sheet = page.getByRole('dialog', { name: 'Import this backup?' });
  await expect(sheet).toContainText('Backup from Dec 3, 2026: 1 card and 0 routines.');
  await expect(sheet).toContainText(
    'Importing replaces everything you have now: 2 cards and 0 routines, and all your settings.',
  );
  await captureScreen(page, testInfo, 'settings-import', false);
  await sheet.getByRole('button', { name: 'Replace my data' }).click();
  await expect(page.getByText('Imported 1 card from the Dec 3, 2026 backup.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expectToday(page, ['Make the bed', 'Water the plants']);

  // Again, this time keeping the import.
  await openSettings(page);
  await page.getByLabel('Backup file').setInputFiles(path);
  await sheet.getByRole('button', { name: 'Replace my data' }).click();
  await expect(page.getByText('Imported 1 card from the Dec 3, 2026 backup.')).toBeVisible();
  await expectToday(page, ['Make the bed']);
});

test('a file that is not a backup is refused, and nothing changes', async ({ page }, testInfo) => {
  await openSettings(page);
  const path = testInfo.outputPath('photos.json');
  await writeFile(path, '{"photos": []}');
  await page.getByLabel('Backup file').setInputFiles(path);
  const sheet = page.getByRole('dialog', { name: 'Can’t import this file' });
  await expect(sheet).toContainText('That file isn’t a Digital Tickler backup.');
  await sheet.getByRole('button', { name: 'OK' }).click();
  await expect(sheet).toBeHidden();
});

test('an empty box offers to restore a backup on the welcome screen (D-177)', async ({
  page,
  browser,
}, testInfo) => {
  await addCard(page, 'Make the bed');
  await openSettings(page);
  const backup = page.getByRole('region', { name: 'Backup' });
  // The app asks the browser to keep the cards for good; Settings says how that went.
  await expect(backup.getByRole('status')).toBeVisible();
  await backup.scrollIntoViewIfNeeded();
  await captureScreen(page, testInfo, 'settings-storage', false);
  const download = page.waitForEvent('download');
  await backup.getByRole('button', { name: 'Export my data' }).click();
  const path = testInfo.outputPath('backup.json');
  await (await download).saveAs(path);

  // A fresh box, as if the browser had lost the cards.
  const fresh = await browser.newContext(testInfo.project.use);
  const empty = await fresh.newPage();
  await empty.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await empty.emulateMedia({ reducedMotion: 'reduce' });
  await empty.goto('/');
  await expect(
    empty.getByRole('heading', { level: 1, name: 'Welcome to Digital Tickler' }),
  ).toBeVisible();
  await expect(empty.getByRole('button', { name: 'Restore from a backup…' })).toBeVisible();
  await captureScreen(empty, testInfo, 'first-run-restore');
  await empty.getByLabel('Backup file').setInputFiles(path);
  await expect(empty.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(empty.getByText('Restored 1 card from the Dec 3, 2026 backup.')).toBeVisible();
  await expect(
    empty
      .getByRole('list', { name: 'Today’s cards' })
      .getByRole('heading', { name: 'Make the bed' }),
  ).toBeVisible();
  await fresh.close();
});
