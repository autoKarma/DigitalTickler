import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
});

/** A one-time card for today, from the editor, then back to Today. */
async function startWith(page: Page, title: string) {
  await page.goto('/');
  await finishFirstRun(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  await page.getByLabel('Date').fill('2026-12-03');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(page.getByText(`Filed “${title}”`)).toBeHidden({ timeout: 10_000 });
}

const table = (page: Page) => page.getByRole('list', { name: 'Today’s cards' });

/** Opens the app on a later day, on Today, as a person would. */
async function openOn(page: Page, when: string) {
  await page.clock.setFixedTime(new Date(when));
  await page.goto('/#/');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

test('finish a card, follow it up from the toast, and find the follow-up on Today tomorrow', async ({
  page,
}, testInfo) => {
  await startWith(page, 'Call the doctor');
  await page.getByRole('button', { name: 'Done: Call the doctor' }).click();
  await expect(page.getByText('Done: “Call the doctor”')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  await captureScreen(page, testInfo, 'follow-up-toast');

  await page.getByRole('button', { name: 'Follow up' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue(
    'Follow up: Call the doctor',
  );
  await expect(page.getByLabel('Date')).toHaveValue('2026-12-04');
  await expect(page.getByText('Done: “Call the doctor”')).toBeHidden();
  await captureScreen(page, testInfo, 'follow-up-editor');

  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Follow up: Call the doctor”')).toBeVisible();

  await openOn(page, '2026-12-04T09:00:00');
  await expect(
    table(page).getByRole('heading', { name: 'Follow up: Call the doctor' }),
  ).toBeVisible();
});

test('a follow-up can go to a day of the user’s choosing', async ({ page }) => {
  await startWith(page, 'Call the plumber');
  await page.getByRole('button', { name: 'Done: Call the plumber' }).click();
  await page.getByRole('button', { name: 'Follow up' }).click();
  await page.getByLabel('Date').fill('2026-12-07');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Follow up: Call the plumber”')).toBeVisible();

  await openOn(page, '2026-12-04T09:00:00');
  await expect(table(page).getByRole('heading', { name: /Follow up/ })).toHaveCount(0);
  await openOn(page, '2026-12-07T09:00:00');
  await expect(
    table(page).getByRole('heading', { name: 'Follow up: Call the plumber' }),
  ).toBeVisible();
});

test('leaving a follow-up untouched leaves nothing behind', async ({ page }) => {
  await startWith(page, 'Book the vet');
  await page.getByRole('button', { name: 'Done: Book the vet' }).click();
  await page.getByRole('button', { name: 'Follow up' }).click();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Follow up: Book the vet');
  await page.getByRole('link', { name: 'Today' }).click();
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('');

  await openOn(page, '2026-12-04T09:00:00');
  await expect(table(page).getByRole('article')).toHaveCount(0);
});
