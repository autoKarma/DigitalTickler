import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { openHousehold } from './household';

// Visual baselines for the key screens (part 11.6b, D-190). Every screen is drawn from the
// household fixture, with a fixed clock and no motion, so it is the same on every run.
// The baselines live in e2e/__screenshots__/<project>/. They are made on CI and checked
// only there (its fonts differ from other machines, D-166); `VISUAL=1` checks them
// locally. To accept a changed screen, delete its file: the next CI run writes it afresh
// (and fails that once), and it is committed from the screenshots artifact.

/** Compares the whole page with its baseline; a mismatch fails the test but not the rest. */
async function screen(page: Page, name: string) {
  await expect.soft(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
}

async function open(page: Page, hash: string, heading: string | RegExp) {
  await page.goto(`/${hash}`);
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('the welcome screen', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-07T08:00:00'));
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Welcome to Digital Tickler' }),
  ).toBeVisible();
  await screen(page, 'welcome');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Want a head start?' })).toBeVisible();
  await screen(page, 'head-start');
});

test('the household’s screens', async ({ page }, testInfo) => {
  test.slow();
  await openHousehold(page, testInfo);
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Imported' })).toHaveCount(0);
  await screen(page, 'today');

  // The card box, open on the top bar.
  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Card box/ })
    .click();
  await expect(page.getByRole('dialog', { name: 'Card box' })).toBeVisible();
  await screen(page, 'card-box');
  await page.keyboard.press('Escape');

  await open(page, '#/box/nextWeek', 'Next week');
  await screen(page, 'folder');
  await open(page, '#/card/h-hall', 'Edit card');
  await screen(page, 'editor-project');
  await open(page, '#/card/h-laundry', 'Edit card');
  await screen(page, 'editor-recurring');
  await open(page, '#/routine/h-routine-up', /Up and dressed|Routine/);
  await screen(page, 'routine');
  await open(page, '#/cards/all', 'Cards');
  await screen(page, 'cards');
  await open(page, '#/zone/h-zone-kitchen', 'Zone');
  await screen(page, 'zone');
  await open(page, '#/catch-up', 'Catch up');
  await screen(page, 'catch-up');
  await open(page, '#/settings', 'Settings');
  await screen(page, 'settings');
});

test('the weekly review, on the household’s next Sunday', async ({ page }, testInfo) => {
  await openHousehold(page, testInfo);
  await page.clock.setFixedTime(new Date('2026-12-13T09:00:00'));
  await page.reload();
  await open(page, '#/review', 'Weekly review');
  await screen(page, 'weekly-review');
});

test('an empty Today, just after the first run', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-07T08:00:00'));
  await page.goto('/');
  await finishFirstRun(page);
  await screen(page, 'today-empty');
});
