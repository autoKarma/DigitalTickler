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

test('Classic tickler: choose it, file behind a day and a month, see them in the box (part 10.1)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await page.getByText('Classic tickler').click();
  await expect(page.getByRole('radio', { name: /Classic tickler/ })).toBeChecked();
  await captureScreen(page, testInfo, 'first-run-classic');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();

  // Next week files on the 10th; Next month goes behind January (D-172).
  await page.getByRole('link', { name: 'New card' }).click();
  const title = page.getByRole('textbox', { name: 'Title' });
  const chips = page.getByRole('group', { name: 'Quick file' });
  await title.fill('Renew the library books');
  await chips.getByRole('button', { name: 'Next week' }).click();
  await expect(page.getByText('Filed “Renew the library books”')).toBeVisible();
  await title.fill('Plan the garden');
  await chips.getByRole('button', { name: 'Next month' }).click();
  await expect(page.getByText('Filed “Plan the garden”')).toBeVisible();

  const box = await openBox(page);
  // 1–31, January–December, Someday and Archive.
  await expect(box.getByRole('button')).toHaveCount(45);
  await expect(box.getByRole('button', { name: '31', exact: true })).toBeVisible();
  await expect(box.getByRole('button', { name: 'January', exact: true })).toBeVisible();
  await captureScreen(page, testInfo, 'card-box-classic');
  await page.keyboard.press('Escape');

  await openFolder(page, '10');
  await expect(folderCards(page)).toHaveCount(1);
  await expect(folderCards(page)).toContainText('Renew the library books');

  await openFolder(page, 'January');
  await expect(folderCards(page)).toHaveCount(1);
  await expect(folderCards(page)).toContainText('Plan the garden');
  await captureScreen(page, testInfo, 'folder-classic-month');

  // Today's tab is the 3rd: it opens Today.
  await (await openBox(page)).getByRole('button', { name: '3', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await captureScreen(page, testInfo, 'today-classic');
});

test('Classic tickler has no month tab switch in Settings (part 10.1)', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Classic tickler').click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Calendar' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /A tab for each month/ })).toHaveCount(0);
});
