import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { openCards } from './nav';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

async function fileCard(
  page: Page,
  title: string,
  type: 'Idea' | 'Project' | 'One-time' | 'Daily',
  date?: string,
) {
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  await page.getByRole('radio', { name: type }).click();
  if (date !== undefined) await page.getByLabel('Date').fill(date);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
}

const rows = (page: Page) => page.getByRole('list', { name: 'Cards' }).getByRole('link');

test('every card in one place: search, filter, sort, list and grid (part 7.2a)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await fileCard(page, 'Make the bed', 'Daily');
  await fileCard(page, 'Call mom', 'One-time', '2026-12-03');
  await fileCard(page, 'Book flights', 'One-time', '2026-12-19');
  await fileCard(page, 'Pick up the cake', 'One-time', '2026-12-05');
  await fileCard(page, 'Learn pottery', 'Idea');
  await fileCard(page, 'Clean out the garage', 'Project');

  await page.getByRole('button', { name: 'Dismiss' }).click();
  await openCards(page);
  await expect(rows(page)).toHaveText([
    /Make the bed\s*Every day/,
    /Call mom\s*Today/,
    /Pick up the cake\s*Saturday/,
    /Book flights\s*Sat, Dec 19/,
    /Learn pottery\s*Someday/,
    /Clean out the garage\s*Someday/,
  ]);
  await expect(page.getByRole('status').filter({ hasText: /cards?$/ })).toHaveText('6 cards');
  await captureScreen(page, testInfo, 'cards-list');

  await page.getByRole('button', { name: /^Type/ }).click();
  const menu = page.getByRole('dialog', { name: 'Type' });
  await menu.getByLabel('Idea').check();
  await menu.getByLabel('Project').check();
  await captureScreen(page, testInfo, 'cards-filter-menu', false);
  await menu.getByRole('button', { name: 'Done' }).click();
  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByRole('button', { name: /^Type: 2/ })).toBeVisible();

  await page.getByRole('button', { name: 'Clear Type' }).click();
  await page.getByRole('searchbox', { name: 'Search cards' }).fill('cake');
  await expect(rows(page)).toHaveText([/Pick up the cake/]);
  await page.getByRole('searchbox', { name: 'Search cards' }).fill('');

  await page.getByRole('button', { name: 'Grid' }).click();
  await expect(page.getByRole('list', { name: 'Cards' }).getByRole('article')).toHaveCount(6);
  await captureScreen(page, testInfo, 'cards-grid');
  // Remembered, and a tap opens the card.
  await page.reload();
  await page.getByRole('link', { name: 'Open Learn pottery' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
});

test('a long title never makes the Cards screen wider than the phone (quick fix, D-178)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  const long = 'Call the insurance company about the claim for the windshield replacement';
  await fileCard(page, long, 'One-time', '2026-12-05');
  await fileCard(page, 'Supercalifragilisticexpialidociouslylongwordwithoutspaces', 'Daily');
  await openCards(page);
  await expect(rows(page).filter({ hasText: long })).toBeVisible();
  const sideways = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  expect(await sideways()).toBe(0);
  await captureScreen(page, testInfo, 'cards-long-titles');
  await page.getByRole('button', { name: 'Grid' }).click();
  expect(await sideways()).toBe(0);
});
